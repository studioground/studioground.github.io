document.addEventListener('DOMContentLoaded', () => {
  if (window.matchMedia("(pointer: fine)").matches) {
    const cursorDot = document.querySelector('[data-cursor-dot]');
    const cursorOutline = document.querySelector('[data-cursor-outline]');
    window.addEventListener('mousemove', (e) => {
      const posX = e.clientX;
      const posY = e.clientY;
      cursorDot.style.left = `${posX}px`;
      cursorDot.style.top = `${posY}px`;
      cursorOutline.animate({ left: `${posX}px`, top: `${posY}px` }, { duration: 500, fill: "forwards" });
    });
    const interactives = document.querySelectorAll('a, button, .svc, .proj-item, .video-overlay, .contact-link, .news-row, .team-row, .modal-close');
    interactives.forEach(el => {
      el.addEventListener('mouseenter', () => {
        cursorOutline.style.width = '60px';
        cursorOutline.style.height = '60px';
        cursorOutline.style.borderColor = 'transparent';
        cursorOutline.style.backgroundColor = 'rgba(166, 43, 34, 0.2)';
      });
      el.addEventListener('mouseleave', () => {
        cursorOutline.style.width = '40px';
        cursorOutline.style.height = '40px';
        cursorOutline.style.borderColor = 'rgba(246, 243, 236, 0.7)';
        cursorOutline.style.backgroundColor = 'transparent';
      });
    });
  }
});

document.addEventListener('DOMContentLoaded', () => {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) entry.target.classList.add('visible');
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.sec-header, .svc, .proj-item, .team-row, .contact-wrap > div, .news-row, #showreel').forEach(el => {
    el.classList.add('fade-up');
    observer.observe(el);
  });

  const nav = document.querySelector('nav');
  window.addEventListener('scroll', () => {
    if (window.scrollY > 50) nav.classList.add('scrolled');
    else nav.classList.remove('scrolled');
  });

  const projList = document.querySelector('.proj-list');
  if (projList) {
    let isDown = false;
    let startX = 0;
    let scrollLeft = 0;
    let moved = false;

    const startDrag = (pageX) => {
      isDown = true;
      moved = false;
      projList.classList.add('dragging');
      startX = pageX - projList.offsetLeft;
      scrollLeft = projList.scrollLeft;
    };

    const moveDrag = (pageX) => {
      if (!isDown) return;
      const x = pageX - projList.offsetLeft;
      const walk = (x - startX) * 2;
      if (Math.abs(walk) > 8) moved = true;
      projList.scrollLeft = scrollLeft - walk;
    };

    const endDrag = () => {
      isDown = false;
      projList.classList.remove('dragging');
      setTimeout(() => { moved = false; }, 20);
    };

    projList.addEventListener('mousedown', (e) => {
      startDrag(e.pageX);
    });

    projList.addEventListener('mousemove', (e) => {
      if (!isDown) return;
      e.preventDefault();
      moveDrag(e.pageX);
    });

    projList.addEventListener('mouseleave', endDrag);
    projList.addEventListener('mouseup', endDrag);

    projList.addEventListener('touchstart', (e) => {
      startDrag(e.touches[0].pageX);
    }, { passive: true });

    projList.addEventListener('touchmove', (e) => {
      moveDrag(e.touches[0].pageX);
    }, { passive: true });

    projList.addEventListener('touchend', endDrag);

    const prevBtn = document.querySelector('.proj-nav.prev');
    const nextBtn = document.querySelector('.proj-nav.next');
    if (prevBtn && nextBtn) {
      prevBtn.addEventListener('click', () => {
        projList.scrollBy({ left: -490, behavior: 'smooth' });
      });
      nextBtn.addEventListener('click', () => {
        projList.scrollBy({ left: 490, behavior: 'smooth' });
      });
    }
  }

  const projItems = document.querySelectorAll('.proj-item');
  projItems.forEach(item => {
    const media = item.querySelector('.proj-media');
    if (media && media.tagName.toLowerCase() === 'video') {
      item.addEventListener('mouseenter', () => {
        if (media.paused) media.play().catch(() => {});
      });
      item.addEventListener('mouseleave', () => {
        media.pause();
      });
    }
  });

  const showreelSec = document.getElementById('showreel');
  const showreelVideo = document.getElementById('showreel-video');
  const showreelIcon = document.getElementById('showreel-icon');
  const showreelText = document.getElementById('showreel-text');

  if (showreelSec && showreelVideo && showreelIcon && showreelText) {
    showreelSec.addEventListener('click', () => {
      if (showreelText.innerText === 'Preview Unavailable') return;

      if (showreelVideo.paused) {
        showreelVideo.play().then(() => {
          showreelSec.classList.add('is-playing');
          showreelIcon.innerHTML = '❚❚';
          showreelIcon.style.fontSize = '12px';
          showreelText.innerText = 'Pause Showreel';
        }).catch((error) => {
          console.error('Video load or play failed:', error);
          showreelSec.classList.remove('is-playing');
          showreelIcon.innerHTML = '✕';
          showreelIcon.style.fontSize = '16px';
          showreelText.innerText = 'Preview Unavailable';
        });
      } else {
        showreelVideo.pause();
        showreelSec.classList.remove('is-playing');
        showreelIcon.innerHTML = '▶';
        showreelIcon.style.fontSize = '20px';
        showreelText.innerText = 'Play Showreel';
      }
    });
  }

  const teamRows = document.querySelectorAll('.team-row');
  const teamModal = document.getElementById('teamModal');
  const teamModalClose = document.getElementById('teamModalClose');
  const teamModalInitials = document.getElementById('teamModalInitials');
  const teamModalRole = document.getElementById('teamModalRole');
  const teamModalName = document.getElementById('teamModalName');
  const teamModalDesc = document.getElementById('teamModalDesc');
  const teamModalCredits = document.getElementById('teamModalCredits');

  if (teamModal && teamModalClose && teamModalInitials && teamModalRole && teamModalName && teamModalDesc && teamModalCredits) {
    teamRows.forEach(row => {
      row.addEventListener('click', () => {
        teamModalInitials.textContent = row.dataset.initials || 'SG';
        teamModalRole.textContent = row.dataset.role || '';
        teamModalName.textContent = row.dataset.name || '';
        teamModalDesc.textContent = row.dataset.desc || '';

        teamModalCredits.innerHTML = '';
        const credits = (row.dataset.credits || '').split('|').filter(Boolean);

        credits.forEach(credit => {
          const span = document.createElement('span');
          span.className = 'modal-credit';
          span.textContent = credit;
          teamModalCredits.appendChild(span);
        });

        teamModal.classList.add('active');
        document.body.classList.add('modal-open');
      });

      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          row.click();
        }
      });
    });

    teamModalClose.addEventListener('click', () => {
      teamModal.classList.remove('active');
      document.body.classList.remove('modal-open');
    });

    teamModal.addEventListener('click', (e) => {
      if (e.target === teamModal) {
        teamModal.classList.remove('active');
        document.body.classList.remove('modal-open');
      }
    });
  }

  const noticeRow = document.getElementById('hqNoticeRow');
  const newsModal = document.getElementById('newsModal');
  const newsModalClose = document.getElementById('newsModalClose');

  if (noticeRow && newsModal && newsModalClose) {
    const openNewsModal = () => {
      newsModal.classList.add('active');
      document.body.classList.add('modal-open');
    };

    const closeNewsModal = () => {
      newsModal.classList.remove('active');
      document.body.classList.remove('modal-open');
    };

    noticeRow.addEventListener('click', openNewsModal);
    noticeRow.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openNewsModal();
      }
    });

    newsModalClose.addEventListener('click', closeNewsModal);

    newsModal.addEventListener('click', (e) => {
      if (e.target === newsModal) {
        closeNewsModal();
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const activeOverlays = document.querySelectorAll('.modal-overlay.active');
      activeOverlays.forEach(modal => modal.classList.remove('active'));
      document.body.classList.remove('modal-open');
    }
  });
});
