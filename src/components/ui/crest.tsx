/** Original linework shared by navigation and chapter cards. */
export function Crest({ kind = "compass", className = "" }: { kind?: string; className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {kind === "hospital-registration" ? <>
        <path d="M32 6 52 18v22L32 58 12 40V18Z" /><path d="M27 19h10v10h10v10H37v10H27V39H17V29h10Z" /><path d="m24 9 8-5 8 5M8 25v13m48-13v13" />
      </> : kind === "finance-center" ? <>
        <path d="M32 5 54 19v26L32 59 10 45V19Z" /><path d="m10 19 22 14 22-14M32 33v26M21 12l22 14v12M14 44l8-5m20-21 8 5" /><path d="m22 39 10 6 12-7" />
      </> : kind === "ai-discovery" ? <>
        <circle cx="32" cy="32" r="23" /><ellipse cx="32" cy="32" rx="10" ry="27" transform="rotate(45 32 32)" /><path d="m32 13 5 14 14 5-14 5-5 14-5-14-14-5 14-5Z" /><circle cx="13" cy="14" r="3" /><circle cx="52" cy="49" r="3" />
      </> : kind === "reserved-3" ? <>
        <path d="M17 30h30v25H17Z" /><path d="M23 30V19a9 9 0 0 1 18 0v11M32 40v6M7 16l5-5m40 0 5 5M32 3V1" />
      </> : <>
        <circle cx="32" cy="32" r="23" /><circle cx="32" cy="32" r="18" strokeOpacity=".45" /><path d="m32 1 6 24 25 7-25 7-6 24-6-24L1 32l25-7Z" /><path d="m32 19 4 9 9 4-9 4-4 9-4-9-9-4 9-4Z" fill="currentColor" /><path d="M12 12l6 6m28 28 6 6m0-40-6 6M18 46l-6 6" />
      </>}
    </svg>
  );
}
