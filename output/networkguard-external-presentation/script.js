const sections = [...document.querySelectorAll('.scene')];
const reveals = [...document.querySelectorAll('.reveal')];
const progress = document.querySelector('#progress');
const dockButtons = [...document.querySelectorAll('.dock button')];

const revealObserver = new IntersectionObserver(
  entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) entry.target.classList.add('visible');
    });
  },
  { threshold: 0.22 }
);

reveals.forEach(el => revealObserver.observe(el));

function currentSectionIndex() {
  const middle = window.scrollY + window.innerHeight * 0.45;
  let index = 0;
  sections.forEach((section, i) => {
    if (section.offsetTop <= middle) index = i;
  });
  return index;
}

function updateProgress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const pct = max <= 0 ? 0 : (window.scrollY / max) * 100;
  progress.style.width = `${pct}%`;

  const active = sections[currentSectionIndex()]?.id;
  dockButtons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.target === active);
  });
}

function goTo(index) {
  const target = sections[Math.max(0, Math.min(sections.length - 1, index))];
  target?.scrollIntoView({ behavior: 'smooth' });
}

dockButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    document.getElementById(btn.dataset.target)?.scrollIntoView({ behavior: 'smooth' });
  });
});

window.addEventListener('scroll', updateProgress, { passive: true });
window.addEventListener('resize', updateProgress);
window.addEventListener('keydown', event => {
  const index = currentSectionIndex();
  if (event.key === 'ArrowDown' || event.key === 'ArrowRight' || event.key === 'PageDown') {
    event.preventDefault();
    goTo(index + 1);
  }
  if (event.key === 'ArrowUp' || event.key === 'ArrowLeft' || event.key === 'PageUp') {
    event.preventDefault();
    goTo(index - 1);
  }
  if (event.key.toLowerCase() === 'home') {
    event.preventDefault();
    goTo(0);
  }
  if (event.key.toLowerCase() === 'end') {
    event.preventDefault();
    goTo(sections.length - 1);
  }
});

updateProgress();
