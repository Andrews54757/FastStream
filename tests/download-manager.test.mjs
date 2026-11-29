import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import {DownloadStatus} from '../chrome/player/enums/DownloadStatus.mjs';
import {PlayerModes} from '../chrome/player/enums/PlayerModes.mjs';

const source = readFileSync(new URL('../chrome/player/network/DownloadManager.mjs', import.meta.url), 'utf8')
    .replace(/^import .*\r?\n/gm, '').replace(/^export /gm, '');
const complete = {status: DownloadStatus.DOWNLOAD_COMPLETE, aborted: false};
const failed = {status: DownloadStatus.DOWNLOAD_FAILED, aborted: false};

class TestDownloader {
  constructor(speed = 0) {
    this.speed = speed;
  }

  getSpeed() {
    return this.speed;
  }
}

function setup() {
  const DownloadManager = vm.runInNewContext(source + '\nDownloadManager;', {
    DownloadStatus, PlayerModes, FSBlob: class {},
    StandardDownloader: TestDownloader, navigator: {onLine: true}, console: {log() {}},
  });
  return new DownloadManager({
    source: {mode: PlayerModes.ACCELERATED_HLS},
    options: {maximumDownloaders: 6},
    predownloadFragments() {},
    resetFailed() {},
  });
}

test('a canceled download cannot prevent later speed samples from increasing concurrency', () => {
  const manager = setup();
  const downloader = new TestDownloader();
  manager.downloaders.push(downloader);
  manager.onDownloaderFinished(downloader, {...failed, aborted: true});

  downloader.speed = 1_000_000;
  for (let i = 0; i < 3; i++) manager.onDownloaderFinished(downloader, complete);

  assert.equal(manager.downloaders.length, 2);
});

test('zero or non-finite measurements do not count as speed samples', () => {
  for (const speed of [0, Infinity, NaN]) {
    const manager = setup();
    const downloader = new TestDownloader(speed);
    manager.downloaders.push(downloader);
    manager.onDownloaderFinished(downloader, complete);

    downloader.speed = 1_000_000;
    for (let i = 0; i < 2; i++) manager.onDownloaderFinished(downloader, complete);
    assert.equal(manager.downloaders.length, 1);
    manager.onDownloaderFinished(downloader, complete);
    assert.equal(manager.downloaders.length, 2);
  }
});

test('removing a failed downloader starts a fresh speed test for the remaining pool', () => {
  const manager = setup();
  const first = new TestDownloader(1_000_000);
  const second = new TestDownloader(1_000_000);
  manager.downloaders.push(first, second);
  manager.onDownloaderFinished(first, complete);
  manager.onDownloaderFinished(second, complete);
  manager.onDownloaderFinished(first, complete);
  manager.onDownloaderFinished(second, failed);

  assert.equal(manager.downloaders.length, 1);
  for (let i = 0; i < 2; i++) manager.onDownloaderFinished(first, complete);
  assert.equal(manager.downloaders.length, 1);
  manager.onDownloaderFinished(first, complete);
  assert.equal(manager.downloaders.length, 2);
});
