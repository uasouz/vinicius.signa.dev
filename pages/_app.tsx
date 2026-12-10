import '@/styles/globals.css'
import type { AppProps } from 'next/app'
import { Caveat } from 'next/font/google'

const caveat = Caveat({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-hand' })

export default function App({ Component, pageProps }: AppProps) {
  return (
    <div className={`${caveat.variable} contents`}>
      <Component {...pageProps} />
    </div>
  )
}
