import AboutGame from './AboutGame'
import { useLocale } from './useLocale'
import { mapCredits } from './map-credits.mjs'

export default function AboutLocalized() {
  const { locale, t } = useLocale()
  return (
    <article className="aboutPage"><div className="aboutPage__content" lang={locale}>
      <p className="aboutPage__eyebrow">{t('Unofficial fan project')}</p>
      <h1>{t('About & credits')}</h1>
      <p className="aboutPage__intro">{t('about.intro')}</p>
      <AboutGame />
      <section>
        <h2>{t('Credits and map sources')}</h2>
        <p>{t('about.ownership')}</p>
        <ul>{mapCredits.map(credit => <li key={credit.author}><strong>{credit.author}</strong>: <a href={credit.url}>{credit.title}</a></li>)}</ul>
        <p>{t('about.thanks')} <a href="https://github.com/Elektronixx/TLD-Interactive-Map">TLD Interactive Map</a></p>
      </section>
      <section><h2>{t('Disclaimer')}</h2><p>{t('about.disclaimer')}</p></section>
      <section><h2>{t('Privacy')}</h2><p>{t('about.privacy')}</p></section>
      <section><h2>{t('Feedback and contributions')}</h2><p>{t('about.feedback')} <a href="https://github.com/onematchinterloper/unofficial_long_dark_maps">GitHub</a></p></section>
    </div></article>
  )
}
