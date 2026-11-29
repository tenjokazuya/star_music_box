/* カザキリ パーキング: まとめやく（これまでの相手を よびだして しょうぶ）・タイムキーパー・見物人
 * ほんき = 強化版（D.rivals.<id>_ex、かけきんは けたちがい）/ いつもの = もとの つよさ（ふだんの かけきん）
 */
(function () {
  'use strict';
  var RR = window.RR, K = RR.MapKit;

  // p: ほんきの まえ / w: ほんきで プレイヤーが かった / l: ほんきで プレイヤーが まけた / u: いつもの まえ
  var LINES = {
    kenta: { p: 'へへ、ほんきの おれを みせてやる!|パーツも ぜんぶ かえたんだぜ!', w: 'くっそー! ほんきでも だめか!', l: 'やった! {N}に かったぞ!', u: 'ふつうに しょうぶ だな! まけないぜ!' },
    yasuo: { p: 'コンビニうらの ヤスオ、ほんき モードだ!', w: 'ちぇっ、ほんきでも かなわないか。', l: 'ジュース だい どころじゃ ないぜ!', u: 'いつもの かんじで いこうか。' },
    rin: { p: 'きょうは ほんきで いくね。てかげん なしだよ?', w: 'わあ、やっぱり はやいね!', l: 'えへへ、ほんきの かち!', u: 'いつもどおり たのしく はしろ!' },
    minato: { p: 'あれから ずっと はしりこんだ。|こんどは ヘアピンで ぬかせないぜ。', w: 'ちっ... また ヘアピンか。', l: 'どうだ、まだまだ だろ!', u: 'いつもの いっぽん、いくか。' },
    kaori: { p: 'シルフを もっと かるく したの。|ついて こられる?', w: 'くやしい! でも たのしかった。', l: 'ふふ、かるさの かち ね。', u: 'いつもの シルフで いくよ。' },
    saki: { p: 'カザキリで ほんきの しょうぶ...|ツヅラの かしらと して まけられないね。', w: '...やっぱり あんたは つよい。|ゲンゾウさんの まごだけ ある。', l: 'ほんきの あたしは ちがう でしょ?', u: 'いつもの あたしで いいの? ...いいよ。' },
    ryu: { p: 'カザキリの コーナー、ぜんぶ よんで きた。', w: 'いい ライン だった... くやしいが。', l: 'あしまわりの さが でたな。', u: 'いつもの あしで いく。' },
    nobu: { p: 'ターボを もう いちだん あげて きた。|ブーストの おとを きけ!', w: 'ブーストが かかる まえに... また か!', l: 'のぼりは パワーが ものを いうんだ!', u: 'いつもの ターボで いくぜ。' },
    gou: { p: 'がはは! ほんきの ゴウさまの とうじょうだ!|かけきんも ドーンと いくぜ!', w: 'ぐおお... まいった! もってけ!', l: 'どうだ! これが ほんきの ターボだ!', u: 'おう! いつもの ゴウさまで いくぜ!' },
    tamaki: { p: 'きりが なくても わたしは はやいよ。', w: 'きみの テールランプ... また とおく なった。', l: 'きりの ない よるも わたしの みかた。', u: 'いつもの わたしで いくね。' },
    shinobu: { p: '...カザキリは よく みえる。|だから ごまかしは きかない。', w: '...みごと。もう わたしの まえを はしる ひと。', l: '...まだ まけない。', u: '...いつもどおりに。' },
    jin: { p: 'カザキリで ほんきを だすのは ひさしぶりだ。', w: '...まいった。', l: 'あまくは ないぞ。', u: 'いつもの はしりを みせよう。' },
    kai: { p: 'オロチを さいごまで しあげた。|こんどこそ まけない。', w: 'オロチでも だめ なのか...', l: 'オロチの はなさきを みたか!', u: 'いつもの オロチで いく。' },
    sora2: { p: 'ヌシに かった ひとの ほんき、みせて もらうわ。', w: 'うわさ いじょう ね。みとめるわ。', l: 'ほんきの しょうぶは あまく ないわ。', u: 'いつもの わたしで いいのね?' },
    kurosawa: { p: '...ここなら ヤシャの くせも ない。|ほんきの わたしと はしって もらおう。', w: '...ゲンゾウの はしりを こえたか。', l: '...まだ とおいな。', u: '...いつもどおり はしろう。' },
    hayami: { p: 'ほほう、わしを よびだすとは。|ほんきの ゴーストを みせて やろう。', w: '...みごと じゃ。ゲンゾウも わらって おるわ。', l: 'まだまだ わしも すてた ものでは ないのう。', u: 'ほっほ、かるく ながすかのう。' }
  };

  function faced(id) { var r = RR.State.S.records[id]; return !!(r && (r.w + r.l) > 0); }
  function wonEx(id) { var r = RR.State.S.records[id + '_ex']; return !!(r && r.w > 0); }

  async function organizer(E) {
    var D = RR.Data;
    if (!E.flag('kaza_met')) {
      E.setFlag('kaza_met');
      await E.say('まとめやく', 'よう、みない かおだな。|ここは カザキリとうげ。みちが ひらいて から ほうぼうの はしりやが あつまる。');
      await E.say('まとめやく', 'ここでは みんな {y}ほんき{w}で はしる。|あいてを えらべば よんで きてやるよ。');
      await E.say('まとめやく', 'ほんきの あいつらは パーツも うでも ちがう。かけきんも けたちがいだ。|{y}いつもの{w} はしりで よければ ふだんの かけきんで いい。');
    }
    var list = D.KAZA_ORDER.filter(faced);
    if (!list.length) { await E.say('まとめやく', 'まずは あちこちの とうげで はしって きな。|あいてが いなけりゃ よびようも ない。'); return; }
    var items = list.map(function (id) { return { label: D.rivals[id].name, right: wonEx(id) ? 'ほんき ★' : '', id: id }; });
    items.push({ label: 'やめる' });
    var i = await RR.UI.menu({
      title: 'だれと はしる?', items: items, x: 8, y: 4, w: 150, rows: 7,
      drawExtra: function (g, m) {
        RR.UI.moneyBox(g, 160, 4);
        var it = items[m.sel];
        if (!it.id) return;
        var ex = D.races['kz_' + it.id + '_ex'], us = D.races['kz_' + it.id];
        var rec = RR.State.S.records[it.id + '_ex'] || { w: 0, l: 0 };
        RR.UI.descBox(g, 'ほんき ¥' + E.U.money(ex.stake) + '  いつもの ¥' + E.U.money(us.stake) + '\nほんきとの せんせき ' + rec.w + 'しょう ' + rec.l + 'はい');
      }
    });
    if (i < 0 || !items[i].id) { await E.say('まとめやく', 'また いつでも こいよ。'); return; }
    var id = items[i].id, name = D.rivals[id].name;
    var exRace = 'kz_' + id + '_ex', usRace = 'kz_' + id;
    var c = await E.ask('まとめやく', '{y}' + name + '{w} だな。どっちで はしる?',
      ['ほんき ¥' + E.U.money(D.races[exRace].stake), 'いつもの ¥' + E.U.money(D.races[usRace].stake), 'やめる']);
    if (c === 2 || c < 0) { await E.say('まとめやく', 'また いつでも こいよ。'); return; }
    var raceId = c === 0 ? exRace : usRace;
    if (E.money < D.races[raceId].stake) { await E.say('まとめやく', 'かけきんが たりないな。|かせいで から また きな。'); return; }
    await E.say('まとめやく', c === 0 ? 'よし、ほんきの ' + name + 'を よんで くる。|...きを ひきしめな。' : 'よし、' + name + 'を よんで くる。');
    // あいてを よびだす
    var L = LINES[id];
    await E.fadeOut(12);
    E.spawn({ id: 'guest', x: 14, y: 6, dir: 'left', look: D.rivals[id].look });
    E.face('guest', 'player');
    await E.fadeIn(12);
    await E.say(name, c === 0 ? L.p : L.u);
    var r = await E.race(raceId);
    E.face('guest', 'player');
    if (c === 0) {
      if (r.win) await E.say(name, L.w);
      else if (!r.retire) await E.say(name, L.l);
      else await E.say(name, '...もう おわりか?');
    } else {
      await E.say('まとめやく', r.win ? 'いい はしり だった!' : r.retire ? 'むりは するなよ。' : 'おしかったな。');
    }
    await E.fadeOut(12);
    E.remove('guest');
    await E.fadeIn(12);
  }

  RR.Maps.layer('pa_kaza', 'base', {
    npcs: [
      { id: 'starter', x: 12, y: 6, dir: 'down', look: 'starter', talk: organizer },
      { id: 'ta', x: 20, y: 7, dir: 'left', look: 'man1', talk: K.timeAttack('タイムキーパー', 'ta_kazakiri') },
      { id: 'fan_a', x: 6, y: 7, dir: 'right', look: 'woman2', wander: 1, talk: K.random('みものきゃく', ['ここの ヘアピンは のぼりだから アクセルの あけかたが むずかしいの。', 'ほんきの しょうぶを みに きたの。かけきんの けたが すごいのよ。']) },
      { id: 'fan_b', x: 9, y: 9, dir: 'up', look: 'man2', talk: K.random('みものきゃく', ['まんなかの ゆるい コーナーで どこまで ふめるか だな。', 'あの きいろい まるい くるま、ロマン だよなあ。']) }
    ]
  });
})();
