/*
 * Kasymov Lab – переход из Instagram сразу в приложение (/go/).
 * Ссылка: https://kasymovlab.ru/go/?l=<адрес в base64url>.
 * Без ?l страница показывает конструктор ссылок.
 * Принимаются только адреса из списка SERVICES, чтобы /go/ нельзя было
 * использовать для пересылки на чужие сайты (фишинг под именем домена).
 */
(function (root) {
  'use strict';

  var b64enc = function (s) {
    return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  var b64dec = function (s) {
    s = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return decodeURIComponent(escape(atob(s)));
  };

  var path = function (u) { return u.pathname.replace(/^\/+/, '') + u.search; };
  var seg = function (u) { return u.pathname.split('/').filter(Boolean); };

  // name – подпись, ios – адрес приложения на iPhone (null – открыть в Safari), pkg – пакет Android
  var SERVICES = [
    { re: /(^|\.)music\.yandex\.(ru|com|by|kz|uz)$/, name: 'Яндекс Музыка', pkg: 'ru.yandex.music',
      ios: function (u) { return 'yandexmusic://' + path(u); } },
    { re: /(^|\.)music\.youtube\.com$/, name: 'YouTube Music', pkg: 'com.google.android.apps.youtube.music',
      ios: function (u) { return 'youtubemusic://' + u.host + u.pathname + u.search; } },
    { re: /(^|\.)(youtube\.com|youtu\.be)$/, name: 'YouTube', pkg: 'com.google.android.youtube',
      ios: function (u) {
        if (/youtu\.be$/.test(u.hostname)) return 'youtube://www.youtube.com/watch?v=' + seg(u)[0];
        return 'youtube://www.youtube.com' + u.pathname + u.search;
      } },
    { re: /(^|\.)(t\.me|telegram\.me)$/, name: 'Telegram', pkg: 'org.telegram.messenger',
      ios: function (u) {
        var s = seg(u);
        if (!s.length) return null;
        if (s[0] === 'joinchat' && s[1]) return 'tg://join?invite=' + s[1];
        if (s[0].charAt(0) === '+') {
          var rest = s[0].slice(1);
          return /^\d+$/.test(rest) ? 'tg://resolve?phone=' + rest : 'tg://join?invite=' + rest;
        }
        if (s[0] === 's' && s[1]) s = s.slice(1);
        var q = 'tg://resolve?domain=' + encodeURIComponent(s[0]);
        if (s[1] && /^\d+$/.test(s[1])) q += '&post=' + s[1];
        return q;
      } },
    { re: /(^|\.)instagram\.com$/, name: 'Instagram', pkg: 'com.instagram.android',
      ios: function (u) {
        var s = seg(u);
        if (s.length === 1 && !/^(p|reel|reels|stories|explore|accounts)$/.test(s[0])) return 'instagram://user?username=' + s[0];
        return null;
      } },
    // 30.11.2026: ссылки из BandLink – music.vk.com (VK Музыка) и music.mts.ru (КИОН Музыка); открываются по universal link
    { re: /^music\.vk\.com$/, name: 'VK Музыка', pkg: 'com.uma.musicvk', ios: null },
    { re: /^music\.mts\.ru$/, name: 'КИОН Музыка', pkg: null, ios: null },
    { re: /(^|\.)(vk\.com|vk\.ru|vkvideo\.ru)$/, name: 'ВКонтакте', pkg: 'com.vkontakte.android',
      ios: function (u) { return 'vk://vk.com' + u.pathname + u.search; } },
    // VK Музыка – только музыкальные адреса ВК, а не любые группы и страницы
    { re: /^(m\.)?(vk\.com|vk\.ru)$/, name: 'VK Музыка', pkg: 'com.vkontakte.android',
      ok: function (u) { return /^\/(music|audio|artist)([\/_?-]|$)/.test(u.pathname) || /^\/audios-?\d+$/.test(u.pathname); },
      ios: function (u) { return 'vk://vk.com' + u.pathname + u.search; } },
    { re: /(^|\.)soundcloud\.com$/, name: 'SoundCloud', pkg: 'com.soundcloud.android', ios: null },
    { re: /(^|\.)(deezer\.com|deezer\.page\.link)$/, name: 'Deezer', pkg: 'deezer.android.app',
      ios: function (u) { return /deezer\.com$/.test(u.hostname) ? 'deezer://www.deezer.com' + u.pathname.replace(/^\/[a-z]{2}(?=\/)/, '') : null; } },
    { re: /(^|\.)lnk\.to$/, name: 'Linkfire', pkg: null, ios: null },
    { re: /(^|\.)ffm\.to$/, name: 'Feature.fm', pkg: null, ios: null },
    { re: /(^|\.)wa\.me$/, name: 'WhatsApp', pkg: 'com.whatsapp',
      ios: function (u) {
        var n = (seg(u)[0] || '').replace(/\D/g, '');
        var t = u.searchParams.get('text');
        return n ? 'whatsapp://send?phone=' + n + (t ? '&text=' + encodeURIComponent(t) : '') : null;
      } },
    { re: /(^|\.)open\.spotify\.com$/, name: 'Spotify', pkg: 'com.spotify.music',
      ios: function (u) { var s = seg(u); return s.length >= 2 ? 'spotify:' + s.slice(-2).join(':') : null; } },
    { re: /(^|\.)music\.apple\.com$/, name: 'Apple Music', pkg: 'com.apple.android.music',
      ios: function (u) { return 'music://' + u.host + u.pathname + u.search; } },
    { re: /(^|\.)tiktok\.com$/, name: 'TikTok', pkg: 'com.zhiliaoapp.musically', ios: null },
    { re: /(^|\.)boosty\.to$/, name: 'Boosty', pkg: 'ru.boosty.android', ios: null },
    // 30.11.2026 его «да, добавляй»: BandLink на адресе лейбла МТС (link.label.mts.ru) – та же страница BandLink
    { re: /(^|\.)(band\.link|bnd\.link|sfm\.click)$|^link\.label\.mts\.ru$/, name: 'Bandlink', pkg: null, ios: null },
    { re: /(^|\.)zvuk\.com$/, name: 'Звук', pkg: 'com.zvooq.openplay', ios: null },
    { re: /(^|\.)(kasymovlab\.ru)$/, name: 'Kasymov Lab', pkg: null, ios: null }
  ];

  // Включены только музыкальные сервисы (26.11.2026: сначала только Bandlink, в тот же день – его «да, включай»
  // для площадок и мультиссылок). YouTube, Telegram, ВК целиком, WhatsApp и др. описаны, но выключены,
  // чтобы через наш домен не вели на запрещённые каналы.
  // отдельный сервис (30.11.2026, его выбор «все»): включены все описанные площадки
  var ENABLED = SERVICES.map(function (s) { return s.name; });

  function parse(raw) {
    var u;
    try { u = new URL(String(raw || '').trim()); } catch (e) { return null; }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    u.protocol = 'https:';
    var host = u.hostname.toLowerCase();
    for (var i = 0; i < SERVICES.length; i++) {
      var sv = SERVICES[i];
      if (ENABLED.indexOf(sv.name) >= 0 && sv.re.test(host) && (!sv.ok || sv.ok(u))) return { url: u, svc: sv };
    }
    return null;
  }

  // Все адреса, которыми можно попытаться открыть ссылку
  function targets(raw) {
    var p = parse(raw);
    if (!p) return null;
    var u = p.url, s = p.svc, web = u.href;
    var app = null;
    try { app = s.ios ? s.ios(u) : null; } catch (e) { app = null; }
    var rest = web.replace(/^https:\/\//, '');
    return {
      name: s.name,
      web: web,
      ios: app,
      safari: 'x-safari-https://' + rest,
      // с весны 2026 Instagram блокирует x-safari-https; своя команда Instagram работает по нажатию
      igext: 'instagram://extbrowser/?url=' + encodeURIComponent(web),
      android: 'intent://' + rest + '#Intent;scheme=https;' + (s.pkg ? 'package=' + s.pkg + ';' : '') +
        'S.browser_fallback_url=' + encodeURIComponent(web) + ';end'
    };
  }

  function env(ua) {
    ua = ua || '';
    return {
      ios: /iPhone|iPad|iPod/i.test(ua),
      android: /Android/i.test(ua),
      ig: /Instagram/i.test(ua),
      inApp: /Instagram|FBAN|FBAV|FB_IAB|FBIOS|musical_ly|BytedanceWebview|TikTok|Threads|Barcelona/i.test(ua)
    };
  }

  // Короткие формы: /go/?b=<код> – band.link/<код> (b.sfm.click/код пересылает туда же),
  // /go/?y=<путь> – music.yandex.ru/<путь> (album/1/track/2, artist/3 и т. п., метки utm отбрасываются)
  var SLUG = /^[A-Za-z0-9_-]{1,64}(\/[A-Za-z0-9_-]{1,64}){0,2}$/;
  var YPATH = /^(album|track|artist|playlists|users|label|prerelease|presave)(\/[A-Za-z0-9_.-]{1,64}){1,4}$/;
  function shortParam(web) {
    var u; try { u = new URL(web); } catch (e) { return null; }
    var h = u.hostname.toLowerCase(), path = u.pathname.replace(/^\/+|\/+$/g, '');
    if ((h === 'band.link' || h === 'www.band.link' || h === 'b.sfm.click') && !u.search && SLUG.test(path)) return 'b=' + path;
    if (h === 'music.yandex.ru' && YPATH.test(path)) return 'y=' + path;
    return null;
  }
  function fromShort(q) {
    var b = q.get('b'), y = q.get('y');
    if (b) return SLUG.test(b) ? 'https://band.link/' + b : '';
    if (y) return YPATH.test(y) ? 'https://music.yandex.ru/' + y : '';
    return '';
  }

  var api = { shortParam: shortParam, fromShort: fromShort, b64enc: b64enc, b64dec: b64dec, parse: parse, targets: targets, env: env, SERVICES: SERVICES, ENABLED: ENABLED };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.KLGo = api;
})(typeof window !== 'undefined' ? window : this);
