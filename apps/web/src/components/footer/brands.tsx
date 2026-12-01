/**
 * Payment-method and social badges. Kept as simple, self-drawn marks.
 * The payment list must match what the live payment provider actually supports before launch.
 */

export const PAYMENT_METHODS: { name: string; label: string; className: string }[] = [
  { name: 'Visa', label: 'VISA', className: 'font-black italic tracking-tight text-[#1a1f71] bg-white' },
  { name: 'Mastercard', label: 'mastercard', className: 'font-semibold text-white bg-gradient-to-r from-[#eb001b] via-[#f79e1b] to-[#ff5f00]' },
  { name: 'Apple Pay', label: 'Apple Pay', className: 'font-semibold text-black bg-white' },
  { name: 'Google Pay', label: 'G Pay', className: 'font-semibold text-[#3c4043] bg-white' },
  { name: 'Bitcoin', label: '₿ BTC', className: 'font-bold text-white bg-[#f7931a]' },
  { name: 'Ethereum', label: 'Ξ ETH', className: 'font-bold text-white bg-[#627eea]' },
  { name: 'Tether', label: '₮ USDT', className: 'font-bold text-white bg-[#26a17b]' },
];

type Props = { className?: string };

export function InstagramIcon({ className }: Props) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function TelegramIcon({ className }: Props) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M21.5 3.6 2.9 10.8c-1.3.5-1.2 1.3-.2 1.6l4.8 1.5 1.8 5.6c.2.6.4.8.9.8.4 0 .6-.2.9-.4l2.4-2.3 4.9 3.6c.9.5 1.5.2 1.8-.8l3.2-15.2c.3-1.3-.5-1.9-1.9-1.6Zm-3.4 4.1-8.4 7.6-.3 3.3-1.6-5 9.9-6.2c.5-.3.9 0 .4.3Z" />
    </svg>
  );
}

export function DiscordIcon({ className }: Props) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M19.6 5.3A17 17 0 0 0 15.4 4l-.5 1a15.6 15.6 0 0 0-5.8 0l-.5-1a17 17 0 0 0-4.2 1.3C1.7 9.4 1 13.4 1.3 17.3a17 17 0 0 0 5.2 2.6l1.1-1.7a11 11 0 0 1-1.7-.8l.4-.3a12.2 12.2 0 0 0 11.4 0l.4.3c-.6.3-1.1.6-1.7.8l1.1 1.7a17 17 0 0 0 5.2-2.6c.4-4.6-.7-8.5-3.1-12ZM8.5 14.9c-1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1Zm7 0c-1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1Z" />
    </svg>
  );
}

export const SOCIALS = [
  { name: 'Instagram', handle: '@vault.cases', href: process.env.NEXT_PUBLIC_INSTAGRAM_URL ?? '#', Icon: InstagramIcon, className: 'from-[#feda75] via-[#d62976] to-[#4f5bd5]' },
  { name: 'Discord', handle: 'Vault Community', href: process.env.NEXT_PUBLIC_DISCORD_URL ?? '#', Icon: DiscordIcon, className: 'from-[#5865f2] to-[#404eed]' },
  { name: 'Telegram', handle: '@vault_cases', href: process.env.NEXT_PUBLIC_TELEGRAM_URL ?? '#', Icon: TelegramIcon, className: 'from-[#2aabee] to-[#229ed9]' },
];
