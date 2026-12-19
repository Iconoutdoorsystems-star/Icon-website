  (async function () {
    const box = document.getElementById('introVideo');
    const btn = document.getElementById('playBtn');
    const yt = box.dataset.youtube;
    let hasFile = false;
    if (!yt) {
      try { hasFile = (await fetch(box.dataset.src, { method: 'HEAD' })).ok; } catch (e) {}
    }
    if (!yt && !hasFile) {
      const note = document.createElement('p');
      note.className = 'reel-empty'; note.textContent = 'Video coming soon';
      box.appendChild(note);
      return;
    }
    btn.hidden = false;
    btn.addEventListener('click', () => {
      box.innerHTML = yt
        ? `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(yt)}?autoplay=1&rel=0" title="Meet the person behind ICON" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`
        : `<video src="${box.dataset.src}" controls autoplay playsinline></video>`;
    });
  })();
