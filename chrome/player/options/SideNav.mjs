/**
 * Sidebar navigation for the options page. Only the selected section is shown;
 * during a search every matching section is shown so results are never hidden.
 */
export class SideNav {
  constructor(defaultSectionId) {
    this.nav = document.getElementById('sidenav');
    this.items = Array.from(this.nav?.querySelectorAll('.nav-item[data-section]') || []);
    this.sections = Array.from(document.querySelectorAll('.options-section'));

    this.items.forEach((item) => {
      item.addEventListener('click', () => this.activate(item.dataset.section));
    });

    this.activate(defaultSectionId);
  }

  activate(sectionId) {
    const target = this.items.find((item) => item.dataset.section === sectionId && !item.hidden);
    if (!target) return;
    this.items.forEach((item) => {
      const active = item === target;
      item.classList.toggle('active', active);
      item.setAttribute('aria-current', active ? 'page' : 'false');
    });
    this.sections.forEach((section) => {
      section.classList.toggle('nav-inactive', section.id !== sectionId);
    });
    window.scrollTo(0, 0);
  }
}
