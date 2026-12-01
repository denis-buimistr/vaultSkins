import { notFound } from 'next/navigation';
import { getLocale } from 'next-intl/server';

/**
 * Placeholder legal documents. They MUST be replaced with texts drafted by a lawyer for the
 * operating entity and target jurisdictions before any real-money launch.
 */
const DOCS: Record<string, { en: { title: string; body: string[] }; ru: { title: string; body: string[] } }> = {
  terms: {
    en: {
      title: 'Terms of Service (draft)',
      body: [
        'This is a draft. Final terms will be published by the operating company before launch.',
        'You must be 18 or older and legally allowed to use this service in your country.',
        'Balance can only be used on the platform. Items can be sold back for balance or withdrawn to your own Steam account.',
        'Results are generated randomly on our servers; the chance of every skin is shown on the case page.',
        'We may suspend accounts involved in fraud, multi-accounting, chargebacks or money laundering.',
        'Vault is not affiliated with Valve Corporation.',
      ],
    },
    ru: {
      title: 'Пользовательское соглашение (черновик)',
      body: [
        'Это черновик. Финальная редакция будет опубликована оператором до запуска.',
        'Вам должно быть 18 лет и сервис должен быть законен в вашей стране.',
        'Баланс используется только на платформе. Предметы можно продать за баланс или вывести на свой Steam-аккаунт.',
        'Результаты определяются случайно на наших серверах; шанс каждого скина указан на странице кейса.',
        'Мы можем блокировать аккаунты, связанные с мошенничеством, мультиаккаунтами, чарджбэками или отмыванием средств.',
        'Vault не связан с Valve Corporation.',
      ],
    },
  },
  privacy: {
    en: {
      title: 'Privacy Policy (draft)',
      body: [
        'We store your SteamID, public nickname and avatar, language, trade URL (if provided) and the history of your operations.',
        'We never receive your Steam password. Sign-in happens on steamcommunity.com.',
        'IP addresses are logged for security and fraud prevention.',
        'Payment data is processed by the payment provider; we never see card numbers.',
      ],
    },
    ru: {
      title: 'Политика конфиденциальности (черновик)',
      body: [
        'Мы храним SteamID, публичный ник и аватар, язык, трейд-ссылку (если указана) и историю операций.',
        'Мы никогда не получаем ваш пароль Steam. Вход происходит на steamcommunity.com.',
        'IP-адреса записываются в целях безопасности и защиты от мошенничества.',
        'Платёжные данные обрабатывает платёжный провайдер; номера карт мы не видим.',
      ],
    },
  },
  'responsible-gaming': {
    en: {
      title: 'Responsible gaming',
      body: [
        'Case opening is a game of chance. On average you get back less than you spend.',
        'Set a daily deposit limit or take a break (self-exclusion) in Profile → Settings.',
        'Never play with money you cannot afford to lose, and never try to win back losses.',
        'If gambling stops being fun, seek help: BeGambleAware.org, GamCare.org.uk, Gamblers Anonymous.',
      ],
    },
    ru: {
      title: 'Ответственная игра',
      body: [
        'Открытие кейсов — игра на удачу. В среднем вы получаете меньше, чем тратите.',
        'Установите дневной лимит пополнений или возьмите паузу (самоисключение) в Профиль → Настройки.',
        'Не играйте на деньги, которые не можете позволить себе потерять, и не пытайтесь отыграться.',
        'Если игра перестала приносить удовольствие, обратитесь за помощью: BeGambleAware.org, GamCare.org.uk, «Анонимные игроки».',
      ],
    },
  },
};

export default async function LegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  const entry = DOCS[doc];
  if (!entry) notFound();
  const locale = (await getLocale()) === 'ru' ? 'ru' : 'en';
  const d = entry[locale];
  return (
    <article className="panel mx-auto max-w-3xl space-y-5 p-6 sm:p-10">
      <h1 className="font-display text-2xl font-bold sm:text-3xl">{d.title}</h1>
      <ol className="space-y-4">
        {d.body.map((p, i) => (
          <li key={p} className="flex gap-4 leading-relaxed text-ink-300">
            <span className="font-mono text-sm text-lime/70">{String(i + 1).padStart(2, '0')}</span>
            <span>{p}</span>
          </li>
        ))}
      </ol>
    </article>
  );
}
