// Меню разработчика: 5 быстрых нажатий на аватар в лобби -> ключ -> создание промокодов.
// Сам ключ в коде не хранится: здесь только зашифрованная им подпись.
import { CASES, SKINS, rewardLabel, saveCustomPromo, skinTitle } from './economy';
import type { Economy } from './economy';
import { CHARMS, RARITIES } from './types';
import type { CharmId, PromoResult, Reward } from './types';

const PUBLIC_KEY = 'BGQK9JLjDtYrLa0_bdaVyWn0olfqajncZY9KEw6J9ZouOQxQB7mklFCllZYGy_deistpITeVAW56ThBXs2UF3s0';
const SALT = 'ExYTWeoXMxb11wp66Z6f-w';
const IV = 'E72V8cueczDDt2UT';
const LOCKED_KEY = 'rXGn2logjZoO-dilkjyyFSbvYeJw45gWNOrfKIlm5AQjXpLtuxrNJSiNmGrTNy7SdkvXS4ERv9Z1swk3xYgOKd44v6KnbwLO1GMV-dbQ9o-20OiIuu6Hh6vQlSaLo08iiIQkw3pdSeotb_zc_GgeTL0xDQhCE4Uwum5DYyc3v766Bv9mtxDcwI6RbFrrha1S9v-FqRjPg2c5Wg';

const STORE = 'standvibe-dev-codes';
const PREFIX = 'SV1.';
const ALGO = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const SIGN = { name: 'ECDSA', hash: 'SHA-256' } as const;

const toB64 = (data: ArrayBuffer | Uint8Array): string =>
  btoa(String.fromCharCode(...new Uint8Array(data))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const normalize = (name: string): string => name.trim().toUpperCase();

function localCodes(): Record<string, Reward> {
  try {
    const data = JSON.parse(localStorage.getItem(STORE) ?? '{}');
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

function saveCodes(codes: Record<string, Reward>): void {
  try {
    localStorage.setItem(STORE, JSON.stringify(codes));
  } catch {
    // приватный режим: коды живут до перезагрузки
  }
}

/** расшифровать ключ подписи; бросает ошибку, если ключ разработчика неверный */
async function unlock(input: string): Promise<CryptoKey> {
  const secret = new TextEncoder().encode(normalize(input).replace(/[^A-Z0-9]/g, ''));
  const base = await crypto.subtle.importKey('raw', secret, 'PBKDF2', false, ['deriveKey']);
  const aes = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: fromB64(SALT), iterations: 250000, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['decrypt'],
  );
  const pkcs8 = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(IV) }, aes, fromB64(LOCKED_KEY));
  return crypto.subtle.importKey('pkcs8', pkcs8, ALGO, false, ['sign']);
}

/** длинный код, который сработает на любом устройстве */
async function makeShareCode(key: CryptoKey, name: string, reward: Reward): Promise<string> {
  const payload = new TextEncoder().encode(JSON.stringify({ n: name, r: reward }));
  const signature = await crypto.subtle.sign(SIGN, key, payload);
  return `${PREFIX}${toB64(payload)}.${toB64(signature)}`;
}

async function readShareCode(code: string): Promise<{ n: string; r: Reward } | null> {
  try {
    const [body, signature] = code.slice(PREFIX.length).split('.');
    const payload = fromB64(body);
    const pub = await crypto.subtle.importKey('raw', fromB64(PUBLIC_KEY), ALGO, false, ['verify']);
    const ok = await crypto.subtle.verify(SIGN, pub, fromB64(signature), payload);
    return ok ? JSON.parse(new TextDecoder().decode(payload)) : null;
  } catch {
    return null;
  }
}

/** Единая точка ввода промокода: свои, подписанные и встроенные */
export async function redeemCode(eco: Economy, input: string): Promise<PromoResult> {
  const raw = input.replace(/\s+/g, '');
  if (raw.startsWith(PREFIX)) {
    const data = await readShareCode(raw);
    return data ? eco.redeemReward(`DEV:${normalize(data.n)}`, data.r) : { status: 'unknown' };
  }
  return eco.redeemPromo(input);
}

const CSS = `
#dev-modal { z-index: 40; }
#dev-modal[hidden] { display: none; }
#dev-modal input, #dev-modal textarea, #dev-modal select { -webkit-user-select: text; user-select: text;
  width: 100%; font: 16px/1.4 inherit; color: #fff; background: #2a2148; border: 1px solid #ffffff33;
  border-radius: 4px; padding: 8px; }
#dev-modal label { width: 100%; display: grid; grid-template-columns: 120px 1fr; gap: 8px; align-items: center; text-align: left; }
#dev-modal textarea { height: 80px; font-size: 12px; word-break: break-all; }
#dev-modal .dev-row { width: 100%; display: flex; gap: 8px; justify-content: space-between; align-items: center; text-align: left; }
`;

const STATUS = { used: 'Этот код уже использован', unknown: 'Код не найден', empty: 'Введите код' };

const options = (list: [string, string][]): string =>
  `<option value="">нет</option>` + list.map(([value, text]) => `<option value="${value}">${text}</option>`).join('');
const escape = (text: string): string =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function initDevMenu(eco: Economy): void {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const modal = document.createElement('div');
  modal.id = 'dev-modal';
  modal.className = 'modal';
  modal.hidden = true;
  document.body.appendChild(modal);

  /** живёт только до перезагрузки страницы */
  let signKey: CryptoKey | null = null;

  const el = <T extends HTMLElement = HTMLInputElement>(id: string) => modal.querySelector(`#${id}`) as T;
  const value = (id: string): string => el(id).value.trim();
  const amount = (id: string): number => Math.min(1_000_000, Math.max(0, Math.floor(Number(value(id)) || 0)));
  const say = (text: string) => (el<HTMLElement>('dev-msg').textContent = text);

  function showLogin(): void {
    modal.innerHTML =
      `<div class="box"><h2>Разработчик</h2>` +
      `<input id="dev-key" type="password" placeholder="Ключ" autocomplete="off" autocapitalize="characters">` +
      `<p id="dev-msg"></p><button data-do="login">Войти</button><button data-do="close">Закрыть</button></div>`;
  }

  function showEditor(): void {
    const codes = Object.entries(localCodes());
    const field = (id: string, label: string, control: string) => `<label for="${id}">${label}${control}</label>`;
    const number = (id: string) => `<input id="${id}" type="number" inputmode="numeric" min="0" placeholder="0">`;
    const select = (id: string, list: [string, string][]) => `<select id="${id}">${options(list)}</select>`;
    modal.innerHTML =
      `<div class="box"><h2>Новый промокод</h2>` +
      field('dev-name', 'Название', `<input id="dev-name" maxlength="24" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="mycode">`) +
      field('dev-gold', 'Gold', number('dev-gold')) +
      field('dev-silver', 'Silver', number('dev-silver')) +
      field('dev-case', 'Кейс', select('dev-case', CASES.map((c) => [c.id, c.name]))) +
      field('dev-skin', 'Скин', select('dev-skin', SKINS.map((s) => [s.id, `${skinTitle(s)} (${s.rarity})`]))) +
      field('dev-charm', 'Брелок', select('dev-charm', Object.values(CHARMS).map((c) => [c.id, c.name]))) +
      field('dev-rarity', 'Фрагменты', select('dev-rarity', RARITIES.map((r) => [r, r]))) +
      field('dev-count', 'Сколько фрагм.', number('dev-count')) +
      `<button data-do="create">Создать</button><p id="dev-msg"></p>` +
      `<textarea id="dev-out" readonly placeholder="Здесь появится код для друзей"></textarea>` +
      `<button data-do="copy">Скопировать код</button>` +
      `<h3>Мои коды на этом устройстве</h3>` +
      (codes.length
        ? codes.map(([name, r]) => `<div class="dev-row"><span><b>${escape(name)}</b><br><small>${escape(rewardLabel(r))}</small></span>` +
          `<button data-do="delete" data-name="${escape(name)}">Удалить</button></div>`).join('')
        : '<p>Пока нет</p>') +
      `<h3>Проверить код</h3><input id="dev-try" autocomplete="off" placeholder="Код">` +
      `<button data-do="try">Активировать</button><p id="dev-try-msg"></p>` +
      `<button data-do="close">Закрыть</button></div>`;
  }

  async function login(): Promise<void> {
    if (!crypto.subtle) return void say('Нужен HTTPS (GitHub Pages) или localhost');
    say('Проверка...');
    try {
      signKey = await unlock(value('dev-key'));
      showEditor();
    } catch {
      say('Неверный ключ');
    }
  }

  async function create(): Promise<void> {
    const name = value('dev-name');
    if (!/^[A-Za-zА-Яа-яЁё0-9_-]{3,24}$/.test(name)) return void say('Название: 3–24 буквы или цифры без пробелов');
    const reward: Reward = {};
    if (amount('dev-gold')) reward.gold = amount('dev-gold');
    if (amount('dev-silver')) reward.silver = amount('dev-silver');
    if (value('dev-case')) reward.caseId = value('dev-case');
    if (value('dev-skin')) reward.skinId = value('dev-skin');
    if (value('dev-charm')) reward.charmId = value('dev-charm') as CharmId;
    if (value('dev-rarity') && amount('dev-count')) reward.fragments = { [value('dev-rarity')]: amount('dev-count') };
    if (!Object.keys(reward).length) return void say('Выберите, что давать за код');
    if (!signKey) return showLogin();

    const share = await makeShareCode(signKey, name, reward);
    // убираем прежний код с тем же словом в другом регистре и сохраняем слово как введено
    saveCodes(Object.fromEntries(Object.entries(localCodes()).filter(([word]) => normalize(word) !== normalize(name))));
    saveCustomPromo(name, reward);
    showEditor();
    el('dev-out').value = share;
    say(`Готово: ${name} = ${rewardLabel(reward)}`);
  }

  async function copy(): Promise<void> {
    const out = el<HTMLTextAreaElement>('dev-out');
    if (!out.value) return void say('Сначала создайте код');
    try {
      await navigator.clipboard.writeText(out.value);
      say('Скопировано');
    } catch {
      out.select();
      say('Выделите и скопируйте вручную');
    }
  }

  async function tryCode(): Promise<void> {
    const result = await redeemCode(eco, value('dev-try'));
    el<HTMLElement>('dev-try-msg').textContent =
      result.status === 'ok' ? `Получено: ${rewardLabel(result.reward)}` : STATUS[result.status];
  }

  modal.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-do]');
    if (!btn) return;
    switch (btn.dataset.do) {
      case 'login': void login(); break;
      case 'create': void create(); break;
      case 'copy': void copy(); break;
      case 'try': void tryCode(); break;
      case 'delete': {
        const codes = localCodes();
        delete codes[btn.dataset.name!];
        saveCodes(codes);
        showEditor();
        break;
      }
      case 'close': modal.hidden = true; break;
    }
  });

  // 5 нажатий на аватар, между нажатиями не больше 0.8 секунды
  let taps = 0;
  let lastTap = 0;
  document.querySelector('.avatar')?.addEventListener('pointerup', () => {
    const now = Date.now();
    taps = now - lastTap < 800 ? taps + 1 : 1;
    lastTap = now;
    if (taps < 5) return;
    taps = 0;
    if (signKey) showEditor();
    else showLogin();
    modal.hidden = false;
  });
}
