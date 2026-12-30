// Nothing loads from YouTube's player until someone presses play
document.addEventListener('click', function (event) {
   var link = event.target.closest && event.target.closest('a[data-yt]');

   // YouTube refuses to play inside pages opened from a computer's disk (error 153),
   // so there the link simply opens the video on YouTube
   if (link && location.protocol === 'file:') {
      link.target = '_blank';
      link.rel = 'noopener';
      return;
   }

   if (!link || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
   }

   event.preventDefault();
   var frame = document.createElement('iframe');
   frame.className = 'yt';
   frame.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(link.dataset.yt) + '?autoplay=1&rel=0';
   frame.title = link.getAttribute('aria-label');
   frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
   frame.allowFullscreen = true;
   frame.referrerPolicy = 'strict-origin-when-cross-origin';
   link.replaceWith(frame);
   frame.focus();
});

// Marks the current section in the automatic menu
document.querySelectorAll('header.site nav a').forEach(function (link) {
   if (link.href.replace(/index\.html$/, '') === location.href.split(/[?#]/)[0].replace(/index\.html$/, '')) {
      link.setAttribute('aria-current', 'page');
   }
});

// Inside a section (a post, or the Sketchbook), its menu item stays lit too
(function () {
   var inside = document.querySelector('[data-in]');
   var item = inside && !document.querySelector('header.site nav a[aria-current]') &&
      document.querySelector('header.site nav li[data-section="' + inside.dataset.in + '"] a');

   if (item) {
      item.setAttribute('aria-current', 'true');
   }
})();

// The race car: one lap when the track first comes into view, forward as you scroll, and over to whichever section you point at
(function () {
   var map = document.querySelector('.map');
   var car = map && map.querySelector('.car');
   var lap = document.getElementById('lap');

   if (!car || !lap || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
   }

   var length = lap.getTotalLength();
   var now = 0, target = 0, speed = 0, last = 0, frame = 0, scrolled = scrollY;

   function place() {
      var at = now % length;
      var back = lap.getPointAtLength((at - 13 + length) % length);
      var front = lap.getPointAtLength((at + 13) % length);
      var angle = Math.atan2(front.y - back.y, front.x - back.x) * 180 / Math.PI;
      car.setAttribute('transform', 'translate(' + (front.x + back.x) / 2 + ' ' + (front.y + back.y) / 2 + ') rotate(' + angle + ')');
   }

   function drive(time) {
      var seconds = Math.min((time - last) / 1000, .05);
      var left = target - now;
      last = time;
      // accelerate gently, then brake for the stopping point
      speed = Math.min(speed + 900 * seconds, 620, left * 3 + 12);
      now = Math.min(now + speed * seconds, target);
      place();

      if (target - now > .5) {
         frame = requestAnimationFrame(drive);
      } else {
         frame = 0;
         speed = 0;
      }
   }

   function go(distance) {
      target = distance;

      if (!frame && target - now > .5) {
         last = performance.now();
         frame = requestAnimationFrame(drive);
      }
   }

   addEventListener('scroll', function () {
      var moved = Math.abs(scrollY - scrolled);
      scrolled = scrollY;
      go(Math.min(Math.max(target, now) + moved * 1.6, now + length));
   }, { passive: true });

   map.querySelectorAll('[data-sector]').forEach(function (link) {
      function visit() {
         var stop = (+link.dataset.sector + .5) / 4 * length;
         go(now + (stop - now % length + length) % length);
      }

      link.addEventListener('pointerenter', function (event) {
         if (event.pointerType === 'mouse') { visit(); }
      });
      link.addEventListener('focus', visit);
      link.addEventListener('visit', visit);
   });

   place();

   if ('IntersectionObserver' in window) {
      var watch = new IntersectionObserver(function (entries) {
         if (entries[0].isIntersecting) {
            watch.disconnect();
            go(Math.max(target, now + length));
         }
      }, { threshold: .4 });
      watch.observe(map);
   } else {
      go(length);
   }
})();

// The white dots: each section's short explanation appears while it is highlighted
(function () {
   var ring = document.querySelector('.ring');

   if (!ring) {
      return;
   }

   var map = ring.querySelector('.map');
   var links = [].slice.call(map.querySelectorAll('[data-sector]'));
   var touch = false;

   function show(link) {
      ring.querySelectorAll('.tip').forEach(function (tip) {
         tip.classList.toggle('on', !!link && tip.dataset.tip === link.dataset.sector);
      });
      links.forEach(function (other) { other.classList.toggle('on', other === link); });
      map.classList.toggle('picking', !!link);
      ring.classList.toggle('told', !!link);
   }

   map.addEventListener('pointerdown', function (event) { touch = event.pointerType !== 'mouse'; });

   links.forEach(function (link) {
      link.addEventListener('pointerenter', function (event) {
         if (event.pointerType === 'mouse') { show(link); }
      });
      link.addEventListener('pointerleave', function (event) {
         if (event.pointerType === 'mouse') { show(null); }
      });
      link.addEventListener('focus', function () {
         if (link.matches(':focus-visible')) { show(link); }
      });
      link.addEventListener('blur', function () { show(null); });
      // a finger cannot hover, so tapping a dot explains and tapping the section opens it
      link.addEventListener('click', function (event) {
         if (touch && event.target.closest('.dot')) {
            event.preventDefault();
            show(link);
            link.dispatchEvent(new CustomEvent('visit'));
         }
      });
   });
})();

// Light and dark: follows the device until the visitor picks one with the button
(function () {
   var root = document.documentElement;
   var button = document.querySelector('.mode');
   var device = matchMedia('(prefers-color-scheme: dark)');

   if (!button) {
      return;
   }

   function isDark() {
      var scheme = getComputedStyle(root).colorScheme;
      return scheme === 'dark' || (scheme !== 'light' && device.matches);
   }

   function label() {
      var dark = isDark();
      button.classList.toggle('is-dark', dark);
      button.setAttribute('aria-label', dark ? button.dataset.light : button.dataset.dark);
   }

   button.addEventListener('click', function () {
      var next = isDark() ? 'light' : 'dark';
      root.dataset.theme = next;
      try { localStorage.setItem('color-mode', next); } catch (error) {}
      label();
   });

   if (device.addEventListener) { device.addEventListener('change', label); }
   new MutationObserver(label).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
   label();
})();

// The reading battery: charges as an article is read, from the title to the last line
(function () {
   var meter = document.querySelector('.charge');
   var article = document.querySelector('.post');

   if (!meter || !article) {
      return;
   }

   var label = meter.querySelector('span');
   var waiting = false;

   function update() {
      waiting = false;
      var box = article.getBoundingClientRect();
      var start = box.top + scrollY;
      var span = Math.max(box.height - innerHeight * .6, 1);
      var level = Math.min(Math.max((scrollY + innerHeight * .4 - start) / span, 0), 1);
      var shown = scrollY > start + 120 && box.height > innerHeight * 1.2;
      meter.style.setProperty('--level', level.toFixed(3));
      meter.classList.toggle('on', shown);
      label.textContent = Math.round(level * 100) + '%';
   }

   function soon() {
      if (!waiting) {
         waiting = true;
         requestAnimationFrame(update);
      }
   }

   addEventListener('scroll', soon, { passive: true });
   addEventListener('resize', soon);
   update();
})();

// Season strip: marks past rounds and the next race, using the visitor's own date
(function () {
   var band = document.querySelector('.season');

   if (!band) {
      return;
   }

   var now = new Date();
   var today = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
   var rounds = [].slice.call(band.querySelectorAll('li[data-date]'));
   var next = null;
   var fill = function (text, values) {
      values.forEach(function (value) { text = text.replace('%s', value); });
      return text;
   };

   rounds.forEach(function (round) {
      if (round.dataset.date < today) {
         round.classList.add('past');
      } else if (!next) {
         next = round;
      }
   });

   var line = band.querySelector('[data-season-next]');

   if (!next) {
      line.textContent = band.dataset.done;
      return;
   }

   next.classList.add('next');
   var parts = next.dataset.date.split('-');
   var days = Math.round((new Date(+parts[0], parts[1] - 1, +parts[2]) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
   var when = days === 0 ? band.dataset.today : days === 1 ? band.dataset.tomorrow : fill(band.dataset.in, [days]);
   line.textContent = fill(band.dataset.next, [next.dataset.n, next.dataset.place, next.dataset.label]) + ', ' + when;

   if (next.dataset.flag) {
      var flag = document.createElement('img');
      flag.className = 'flag';
      flag.src = next.dataset.flag;
      flag.alt = '';
      flag.width = 20;
      flag.height = 15;
      line.prepend(flag);
   }

   // keep the next race in view when the strip scrolls sideways
   var strip = band.querySelector('.season-strip');
   strip.scrollLeft = Math.max(0, next.offsetLeft - strip.clientWidth / 2);
})();

// Topic filters on the Formula E page
(function () {
   var bar = document.querySelector('.filters');

   if (!bar || bar.querySelectorAll('button').length < 2) {
      return;
   }

   var items = [].slice.call(document.querySelectorAll('main [data-topics]'));
   var groups = [].slice.call(document.querySelectorAll('main .kind'));
   var empty = document.querySelector('.filters-empty');
   bar.hidden = false;

   bar.addEventListener('click', function (event) {
      var button = event.target.closest('button');

      if (!button) {
         return;
      }

      var topic = button.dataset.topic;
      bar.querySelectorAll('button').forEach(function (other) {
         other.setAttribute('aria-pressed', other === button ? 'true' : 'false');
      });
      items.forEach(function (item) {
         item.hidden = !!topic && (' ' + item.dataset.topics + ' ').indexOf(' ' + topic + ' ') < 0;
      });

      var shown = 0;
      groups.forEach(function (group) {
         var visible = group.querySelectorAll('[data-topics]:not([hidden])').length;
         group.hidden = !visible;
         shown += visible;
      });

      empty.hidden = shown > 0;
      empty.textContent = shown ? '' : empty.dataset.empty.replace('%s', button.textContent);
   });
})();

// Sketches open large in a viewer, with arrows to move between them
(function () {
   var box = document.querySelector('.lightbox');
   var links = [].slice.call(document.querySelectorAll('a[data-sketch]'));

   if (!box || !links.length || typeof box.showModal !== 'function') {
      return;
   }

   var img = box.querySelector('img');
   var title = box.querySelector('h2');
   var meta = box.querySelector('.lb-meta');
   var more = box.querySelector('.lb-more');
   var prev = box.querySelector('.lb-prev');
   var next = box.querySelector('.lb-next');
   var at = 0, opener = null;

   function show(i) {
      at = (i + links.length) % links.length;
      var link = links[at];
      img.removeAttribute('srcset');
      img.src = link.dataset.src;

      if (link.dataset.srcset) {
         img.srcset = link.dataset.srcset;
         img.sizes = '90vw';
      }

      img.width = link.dataset.w;
      img.height = link.dataset.h;
      img.alt = link.querySelector('img').alt;
      title.textContent = link.dataset.title;
      meta.textContent = link.dataset.date + (link.dataset.medium ? '. ' + box.dataset.drawn.replace('%s', link.dataset.medium) : '');
      more.hidden = !link.dataset.more;
      more.href = link.href;
      prev.hidden = next.hidden = links.length < 2;
   }

   links.forEach(function (link, i) {
      link.addEventListener('click', function (event) {
         if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) {
            return;
         }

         event.preventDefault();
         opener = link;
         show(i);
         box.showModal();
      });
   });

   prev.addEventListener('click', function () { show(at - 1); });
   next.addEventListener('click', function () { show(at + 1); });
   box.querySelector('.lb-close').addEventListener('click', function () { box.close(); });
   box.addEventListener('click', function (event) {
      if (event.target === box) {
         box.close();
      }
   });
   box.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowLeft') { show(at - 1); }
      if (event.key === 'ArrowRight') { show(at + 1); }
   });
   box.addEventListener('close', function () {
      if (opener) {
         opener.focus();
      }
   });

   // swipe on phones
   var startX = null;
   box.addEventListener('touchstart', function (event) { startX = event.touches[0].clientX; }, { passive: true });
   box.addEventListener('touchend', function (event) {
      if (startX === null) { return; }
      var moved = event.changedTouches[0].clientX - startX;
      if (Math.abs(moved) > 50) { show(at + (moved < 0 ? 1 : -1)); }
      startX = null;
   });
})();

// Contents list for long posts (three or more sections)
(function () {
   var nav = document.querySelector('.contents');
   var heads = nav ? [].slice.call(document.querySelectorAll('.entry h2')) : [];

   if (heads.length < 3) {
      return;
   }

   var list = nav.querySelector('ol');
   heads.forEach(function (head, i) {
      if (!head.id) {
         head.id = (head.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section') + '-' + (i + 1);
      }

      var item = document.createElement('li');
      var link = document.createElement('a');
      link.href = '#' + head.id;
      link.textContent = head.textContent;
      item.appendChild(link);
      list.appendChild(item);
   });
   nav.hidden = false;
})();

// Project timeline: one year at a time once a project spans more than one
(function () {
   var tabs = document.querySelector('.pl-years');
   var line = document.querySelector('.pline');

   if (!tabs || !line) {
      return;
   }

   var list = line.querySelector('ol');
   var items = [].slice.call(list.children);

   function pick(year) {
      var shown = 0;
      items.forEach(function (item) {
         item.hidden = item.dataset.year !== year;
         shown += item.hidden ? 0 : 1;
      });
      list.style.setProperty('--n', shown);
      tabs.querySelectorAll('button').forEach(function (button) {
         button.setAttribute('aria-pressed', button.dataset.year === year ? 'true' : 'false');
      });
   }

   tabs.hidden = false;
   tabs.addEventListener('click', function (event) {
      var button = event.target.closest('button');
      if (button) { pick(button.dataset.year); }
   });
   var start = tabs.querySelector('[aria-pressed=true]') || tabs.querySelector('button');
   pick(start.dataset.year);
})();

// Project timeline: on a phone, start scrolled to the post being read
(function () {
   var line = document.querySelector('.pline');
   var here = line && line.querySelector('li.here');

   if (here && line.scrollWidth > line.clientWidth) {
      line.scrollLeft = Math.max(0, here.offsetLeft - line.clientWidth / 2 + here.offsetWidth / 2);
   }
})();

// Uses page: filter by group, and hide or show retired gear
(function () {
   var bar = document.querySelector('.uses-filters');

   if (!bar) {
      return;
   }

   var items = [].slice.call(document.querySelectorAll('.uses-item'));
   var groups = [].slice.call(document.querySelectorAll('.uses-group'));
   var toggle = bar.querySelector('input');
   var topic = '';

   function apply() {
      var old = toggle ? toggle.checked : true;
      items.forEach(function (item) {
         item.hidden = (topic && item.dataset.topics !== topic) || (!old && item.dataset.state === 'retired');
      });
      groups.forEach(function (group) {
         group.hidden = !group.querySelector('.uses-item:not([hidden])');
      });
   }

   bar.hidden = groups.length < 2 && !toggle;
   bar.querySelectorAll('button').forEach(function (button) {
      button.hidden = groups.length < 2;
   });
   bar.addEventListener('click', function (event) {
      var button = event.target.closest('button');

      if (!button) {
         return;
      }

      topic = button.dataset.topic;
      bar.querySelectorAll('button').forEach(function (other) {
         other.setAttribute('aria-pressed', other === button ? 'true' : 'false');
      });
      apply();
   });

   if (toggle) {
      toggle.addEventListener('change', apply);
   }
})();
