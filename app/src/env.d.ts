declare module '*.css'

// false in the single-file demo builds
declare const __SITE__: boolean

declare module '*?raw' {
  const text: string
  export default text
}
