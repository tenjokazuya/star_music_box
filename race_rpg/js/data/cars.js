/* 車種（見た目のみ。性能はすべてパーツで決まる）
 * ふつうの くるま: 値段に大きな差をつけない（高い車が速いと思われないように）
 * しゅみの くるま: 物語の後半から ちゅうこしゃ に並ぶ ロマン車。値段は 一けた〜二けた 上。unlock(S) で解禁
 */
(function () {
  'use strict';
  var RR = window.RR;
  var D = RR.Data = RR.Data || {};
  D.cars = {
    comet: { name: 'コメット', price: 0, desc: 'じいちゃんの ふるい クーペ。リトラクタブル ライトが じまん' },
    tsubame: { name: 'ツバメ', price: 158000, desc: 'ちいさな まるい ハッチバック。まちのりの あいぼう' },
    sylph: { name: 'シルフ', price: 166000, desc: 'かぜを かんじる ちいさな オープンカー' },
    hayate: { name: 'ハヤテ', price: 172000, desc: 'うつくしい ラインの 2ドア クーペ' },
    regulus: { name: 'レグルス', price: 178000, desc: 'しかくい 4ドア セダン。おとなの はしりや むけ' },
    raiden: { name: 'ライデン', price: 186000, desc: 'おおきな ウイングの ラリー セダン' },
    orochi: { name: 'オロチ', price: 194000, desc: 'ながい はなさきの スポーツカー。まちの あこがれ' },
    // ---- しゅみの くるま（ロマン車）----
    hachirou: { name: 'ハチロウ', price: 1860000, hobby: true, color: 'panda', unlock: function (S) { return S.stage >= 3; },
      desc: 'むかしの ちいさな FR クーペ。いまも さがす ひとが おおい' },
    midtwo: { name: 'ミッドツー', price: 2480000, hobby: true, color: 'red', unlock: function (S) { return S.stage >= 3; },
      desc: 'せなかに エンジンを つんだ ちいさな ミッドシップ' },
    s2001: { name: 'S2001', price: 3980000, hobby: true, color: 'silver', unlock: function (S) { return S.stage >= 3; },
      desc: 'はなさきの ながい オープン 2シーター。かぜを たのしむ' },
    rotario: { name: 'ロータリオ', price: 6800000, hobby: true, color: 'yellow', unlock: function (S) { return S.stage >= 4; },
      desc: 'まるい ボディの ロータリー スポーツ。ファンが おおい' },
    skyhigh: { name: 'スカイハイ GT', price: 9800000, hobby: true, color: 'blue', unlock: function (S) { return !!S.cleared; },
      desc: 'まるい 4つの テールが めじるしの でんせつの クーペ' },
    nsy: { name: 'エヌエスワイ', price: 16800000, hobby: true, color: 'white', unlock: function (S) { return !!S.cleared; },
      desc: 'ひくく ひらたい ミッドシップ。くにで いちばんと よばれた' }
  };
  D.carOrder = ['comet', 'tsubame', 'sylph', 'hayate', 'regulus', 'raiden', 'orochi', 'hachirou', 'midtwo', 's2001', 'rotario', 'skyhigh', 'nsy'];
  D.paints = ['red', 'white', 'black', 'blue', 'yellow', 'green', 'silver', 'orange', 'purple', 'panda', 'navy', 'pink', 'teal', 'gold'];
  D.PAINT_PRICE = 10000;
})();
