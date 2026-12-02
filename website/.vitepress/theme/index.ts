import DefaultTheme from 'vitepress/theme'
import { h } from 'vue'
import './custom.css'
import FeatureWall from './components/FeatureWall.vue'

export default {
  extends: DefaultTheme,
  Layout: () => {
    return h(DefaultTheme.Layout)
  },
  enhanceApp({ app }) {
    app.component('FeatureWall', FeatureWall)
  }
}
