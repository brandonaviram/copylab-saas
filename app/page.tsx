import { DirectionWorkspace } from '@/components/DirectionWorkspace'

export default function Home() {
  return <main className="workspace-shell">
    <header className="workspace-header"><span className="brand-mark">C</span><span>Copy Lab</span></header>
    <div className="workspace-intro"><h1>Find what you mean to say.</h1><p>Start with what is true. Find an idea worth developing. Make the words yours.</p></div>
    <DirectionWorkspace />
    <footer className="workspace-footer">Your project stays in this browser. Download it to keep a portable record. <a href="/classic">Open the original generator</a></footer>
  </main>
}
