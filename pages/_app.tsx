import type {AppProps} from 'next/app'
import Head from 'next/head'
import '../styles/globals.css'
import {useEffect} from 'react'

export default function App({Component, pageProps}: AppProps) {
  useEffect(() => {
    try {
      const stored = localStorage.getItem('theme')
      if (stored) {
        document.documentElement.dataset.theme = stored
      } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
        document.documentElement.dataset.theme = 'light'
      } else {
        document.documentElement.dataset.theme = 'dark'
      }
    } catch (e) {
      // ignore
    }
  }, [])

  return (
    <>
      <Head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600;700&display=swap" rel="stylesheet" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <Component {...pageProps} />
    </>
  )
}
