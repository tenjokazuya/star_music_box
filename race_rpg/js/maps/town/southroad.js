/* キリハラ町: 南の道（クリア前は こうじで つうこうどめ、クリア後に カザキリとうげへ） */
(function () {
  'use strict';
  var RR = window.RR;
  var CLOSED = 'さくで ふさがれている。|「この さき みなみの とうげ。どうろ こうじの ため つうこうどめ」';
  RR.Maps.layer('town', 'south_closed', {
    when: function (S) { return S.stage < 5; },
    build: function (M) {
      M.prop('wire_gate', 28, 43);
      [28, 29, 30].forEach(function (x) { M.check(x, 43, async function (E) { await E.msg(CLOSED); }); });
    }
  });
  RR.Maps.layer('town', 'south_open', {
    when: function (S) { return S.stage >= 5; },
    build: function (M) {
      M.prop('cone', 27, 43); M.prop('barrier', 31, 42);
      M.prop('sign', 32, 43, { c: '#c86830' });
      M.check(32, 43, async function (E) { await E.msg('「この さき カザキリとうげ」|こうじが おわって とおれる ように なった みたいだ。'); });
      [28, 29, 30].forEach(function (x) { M.warp(x, 45, { map: 'pa_kaza', x: 'entry' }); });
    }
  });
})();
