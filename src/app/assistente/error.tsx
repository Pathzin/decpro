"use client";
export default function Error({ reset }: { reset: () => void }) { return <main className="workspace-content"><h1>O Assist está indisponível agora</h1><p>Seus eventos continuam disponíveis. Tente novamente em alguns instantes.</p><button onClick={reset}>Tentar novamente</button></main>; }
