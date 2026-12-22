// What anyone sees without a link of their own: the barn, shut.
export function Door() {
  return (
    <main className="table shut">
      <svg viewBox="0 0 240 210" aria-hidden="true">
        <path d="M20 92 62 38 120 12l58 26 42 54v110H20z" fill="#9b2f2a" />
        <path d="M12 96 58 34 120 6l62 28 46 62-9 5-43-56-56-25-56 25-43 56z" fill="#edf2f7" />
        <path d="M66 98h108v104H66z" fill="#7d2420" />
        <path d="M66 98h54v104H66zM120 98h54v104h-54zM66 98l54 104M120 98 66 202M120 98l54 104M174 98l-54 104" fill="none" stroke="#f3e9d6" strokeWidth="5" />
        <path d="M0 200q60-10 120-4t120 2v12H0z" fill="#edf2f7" />
        <circle cx="120" cy="58" r="17" fill="none" stroke="#1f4a38" strokeWidth="9" />
        <path d="m120 74-10 12 2-14zm0 0 10 12-2-14z" fill="#c0242f" />
      </svg>
      <h1>The barn is shut</h1>
      <p>This Christmas card opens with a link of its own. Check that yours is all there, or ask Chris for it.</p>
    </main>
  );
}
