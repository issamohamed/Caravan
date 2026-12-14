declare module '*.css'

declare module '*.jpg' {
  const src: string
  export default src
}

// false in the single-file demo builds
declare const __SITE__: boolean

declare module '*?raw' {
  const text: string
  export default text
}
