/* Übung für WexApps (Technik: wexhainis-stundentracker/core/demo/). Die Apps selbst sind hier nur Platzhalter (demo/app.html).
   Bei Änderungen an der Oberfläche hier mitziehen. */
const ME = 'DEMO_ME';
const iso = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
export function seed() {
  const t = Date.now();
  return { users: { [ME]: { name: 'Lena Müller', email: 'du@uebung.example', apps: true, umz: true, chat: true, std: false, mnr: 79 } }, config: { appsapp: {}, appsmusik: { wish: true, u: [], cid: '' } }, musicWish: { u_max_0: { uid: 'u_max', n: 'Max Mustermann', s: 'Fliegerlied', a: '', t: t - 9e5, v: ['u_max', 'u_eva'], st: 'open' }, u_eva_0: { uid: 'u_eva', n: 'Eva Beispiel', s: 'Narrhallamarsch', a: '', t: t - 6e5, v: ['u_eva'], st: 'open' } }, umzuege: { u1: { title: 'Umzug Musterstadt', date: iso(5), closed: false }, u2: { title: 'Nachtumzug', date: iso(8), closed: false } },
    chats: { d_x: { type: 'dm', members: [ME, 'u_max'], last: { t: t - 6e5, by: 'u_max', name: 'Max', text: 'Hallo!', kind: 'text' } } }, chatState: { [ME]: { read: {} } }, famkids: {} };
}
export function tracks({ $, vis, first, overlay }) {
  const inApp = k => document.documentElement.classList.contains('inapp') && vis('#wbar [data-go=' + k + '].on'), home = () => !document.documentElement.classList.contains('inapp');
  return { member: { steps: [
    { t: 'Willkommen', say: 'Du bist hier als <b>Lena Müller</b> angemeldet. In WexApps findest du alle Vereins-Apps an einer Stelle, mit <b>einer</b> Anmeldung. Alles hier ist nur Übung.', ok: () => true },
    { t: 'Was steht an?', say: 'Unter <b>Für dich</b> steht, was auf dich wartet, zum Beispiel dein nächster Umzug oder ein ungelesener Chat. Ein Tipp führt direkt hin. An den Apps zeigt das ein roter <b>Punkt</b>.', hl: ['.fy'], ok: () => true },
    { t: 'Wetter', say: 'Oben steht das <b>Wetter</b> für deinen Ort. Tippe auf die Karte, dann siehst du die nächsten Stunden und 7 Tage. In der echten App wählst du den Ort selbst oder blendest das Wetter aus.', hl: ['details.wxc:not([open]) > summary'], ok: () => vis('details.wxc[open]') },
    { t: 'App öffnen', say: 'Tippe auf die Kachel <b>WexUmzug</b>. Die App öffnet sich direkt hier.', hl: [() => home() ? first('a.app[data-app=um]') : first('#wbar [data-go=um]')], ok: () => inApp('um') },
    { t: 'App wechseln', say: 'Oben ist die Leiste mit deinen Apps. Tippe dort auf <b>Chat</b>. Es geht auch mit einem großen Wisch nach links oder rechts.', hl: ['#wbar [data-go=ch]'], ok: () => inApp('ch') },
    { t: 'Zurück zum Start', say: 'Tippe in der Leiste oben ganz links auf <b>Start</b>. Die geöffneten Apps bleiben im Hintergrund erhalten.', hl: ['#wbar [data-go=""]'], ok: home },
    { t: 'Noch gesperrte Apps', say: 'Für den Stundentracker ist Lena noch nicht freigegeben. Tippe unten auf <b>Weitere Apps</b>. Die Freigabe macht der Verein, danach erscheint die App von selbst.', hl: ['.lockd:not([open]) > summary'], ok: () => vis('.lockd[open]') },
    { t: 'Familie', say: 'Unter <b>Familie</b> trägst du Kinder ohne eigenes Konto ein oder lädst Familienmitglieder ein, für die du mitbezahlst. Öffne <b>Familie verwalten</b>, tippe auf <b>+ Kind ohne Konto</b> und trage <b>Mia</b> ein.', hl: [() => { const i = overlay() ? first('#inF input') : null; return !i ? null : i.value.trim() ? first('#inF [type=submit]') : i; }, '#famCard [data-fam=kidAdd]', '#famCard:not([open]) > summary'], ok: () => !!document.querySelector('#famCard [data-fam=kidDel]') },
    { t: 'Musikwünsche', say: 'Unter <b>Musik</b> wünschst du dir Lieder und stimmst für andere ab, zum Beispiel für die Busfahrt. Öffne <b>Musik</b> und gib dem <b>Narrhallamarsch</b> mit dem Daumen deine Stimme.', hl: ['.muW[data-w=u_eva_0] .muVo', '#muCard:not([open]) > summary'], ok: () => !!document.querySelector('.muW[data-w=u_eva_0] .muVo.on') },
    { t: 'Mein Konto', say: 'Tippe oben rechts auf dein <b>Profilbild</b>. Hier stellst du Profilbild, Passwort, Benachrichtigungen und Darstellung für alle Apps ein.', hl: ['#who'], ok: () => vis('#modal') },
    { t: 'Geschafft! 🎉', say: 'Eigene Übungen zu Getränke, Stundentracker, WexUmzug und Chat findest du in der jeweiligen App über das <b>?</b> oben. Tippe auf <b>Übung beenden</b>, dann bist du wieder in der echten App.', ok: () => true }
  ] } };
}
