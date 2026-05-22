import { Masthead } from './components/Masthead'
import { ScrollStory } from './components/ScrollStory'
import { IndexSection } from './components/Index'
import { Colophon } from './components/Colophon'
import { useLenis } from './lib/useLenis'
import './App.css'

function App() {
  useLenis()

  return (
    <>
      <Masthead />
      <main>
        <ScrollStory />
        <IndexSection />
      </main>
      <Colophon />
    </>
  )
}

export default App
