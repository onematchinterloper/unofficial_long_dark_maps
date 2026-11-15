import { Link } from 'react-router-dom'
import { useLocale } from './useLocale'

export default function AboutGame() {
  const { t, href } = useLocale()
  return (
    <section aria-labelledby="about-game-title">
      <h2 id="about-game-title">{t('about.gameTitle')}</h2>
      <p>{t('about.gameDescription')}</p>
      <p>{t('about.gameMaps')}</p>
      <p>
        <Link to={href('/maps/')}>{t('Maps')}</Link>{' · '}
        <Link to={href('/starting-locations/')}>{t('Starting locations')}</Link>{' · '}
        <a href="https://www.thelongdark.com/survival-mode/">{t('about.gameOfficial')}</a>
      </p>
    </section>
  )
}
