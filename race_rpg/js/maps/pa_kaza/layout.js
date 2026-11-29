/* カザキリ パーキング: クリア後に 町の南から いける 峠の駐車場（地形）
 * 北の はしが 町へ もどる 道、南の ガードレールの むこうが もみじの たに
 */
(function () {
  'use strict';
  var RR = window.RR;
  var W = 24, H = 14;
  RR.Maps.defineMap('pa_kaza', {
    w: W, h: H, name: 'カザキリ パーキング', bgm: 'pass', amb: 'pass', dark: true, ambient: '#6c5c80',
    build: function (M) {
      M.fill('grass');
      M.border('forest', 1);
      // 町へ もどる 道（北）
      M.rect(11, 0, 3, 2, 'road');
      for (var x = 11; x <= 13; x++) M.warp(x, 0, { map: 'town', x: 'south' });
      M.spot('entry', 12, 1, 'down');
      M.rect(1, 2, W - 2, 1, 'walk');
      M.rect(1, 3, W - 2, H - 7, 'road');
      // 駐車枠
      for (var px = 3; px < W - 3; px += 2) { M.set(px, 3, 'park_t'); M.set(px, 4, 'park'); }
      // 谷側（南）は ガードレールと がけ
      M.rect(1, H - 4, W - 2, 1, 'rail');
      M.rect(1, H - 3, W - 2, 2, 'rock');
      // とめてある くるま
      M.prop('car', 15, 3, { model: 'rotario', color: 'yellow' });
      M.prop('car', 17, 3, { model: 'skyhigh', color: 'blue' });
      M.prop('car', 5, 3, { model: 'hachirou', color: 'panda' });
      M.prop('car', 19, 3, { model: 'orochi', color: 'black' });
      // 自販機・ベンチ・あかり
      M.prop('vending', 2, 2, { c: '#c83838' }); M.prop('vending', 3, 2, { c: '#e08830' }); M.prop('trash', 4, 2);
      M.prop('bench', 8, 9); M.prop('bench', 16, 9);
      M.prop('board', 20, 2);
      M.prop('sign', 9, 1, { c: '#c86830' });
      M.trees([[6, 1, 'autumn'], [17, 1, 'autumn'], [21, 1, 'autumn']]);
      M.lamp(7, 8); M.lamp(18, 8); M.lamp(12, 4);
      M.check(2, 2, async function (E) { await E.food('vending'); });
      M.check(3, 2, async function (E) { await E.food('vending'); });
      M.check(20, 2, async function (E) { await E.msg('けいじばん: 「カザキリ ヒルクライム 2.6KM」|「ヘアピンの まえの 90ど コーナーで ラインを つくれ」'); });
      M.check(9, 1, async function (E) { await E.msg('「カザキリとうげ」|かぜを きりさく ように かけあがる やまみち。'); });
      [5, 12, 19].forEach(function (x) {
        M.check(x, H - 4, async function (E) { await E.msg('ガードレールの むこうは まっかな もみじの たにだ。|よかぜに はっぱが まいあがる。'); });
      });
    }
  });
})();
