export type Voice = string
export type Style = 'normal' | 'ruhig' | 'schnell' | 'lustig' | 'variabel'
export type Speaker = { voice: Voice; style: Style; say?: string }
export type Sample = { voice: Voice; style?: Style; speaker?: string }
export type Language = 'auto' | 'de' | 'en'
export type View = { isAuto: boolean; voice: Voice; isPlaying: boolean; isPanelAuto: boolean; style: Style; language: Language; sampling: Sample | null; speakers: Record<string, Speaker>; tab: 'voice' | 'council' }

declare module 'claude-code' {
  interface PluginState {
    speak: { view: Shaped<View> }
  }
}
