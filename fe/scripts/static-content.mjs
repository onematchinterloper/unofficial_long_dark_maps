import { locales, localizedPath, translate, localizeStartingGroups } from '../src/localization.mjs'
import { mapCredits } from '../src/map-credits.mjs'

export const escapeHtml = value => String(value)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

export function staticContent(route, { maps, startingGroups, baseUrl }) {
  const locale = route.locale ?? 'en'
  const t = value => translate(value, locale)
  startingGroups = localizeStartingGroups(startingGroups, locale)
  const link = (path, label) => `<a href="${escapeHtml(baseUrl + localizedPath(path, locale))}">${escapeHtml(t(label))}</a>`
  const resolveAssetUrl = url => url.startsWith('/') ? `${baseUrl}/${url.replace(/^\/+/, '')}` : url
  const image = (url, label) => { const resolvedUrl = resolveAssetUrl(url); return `<a href="${escapeHtml(resolvedUrl)}"><img src="${escapeHtml(resolvedUrl)}" alt="${escapeHtml(label)}" loading="lazy" /></a>` }
  const navigation = `<nav aria-label="Main navigation">${link('/maps/', 'Maps')} · ${link('/starting-locations/', 'Starting locations')} · ${link('/about/', 'About & credits')} · <a href="${escapeHtml(baseUrl)}/sitemap.html">Sitemap</a></nav>`
  const catalog = group => `<ul>${Object.entries(group).map(([id, node]) => `<li>${link(`/maps/region/${encodeURIComponent(id)}/`, node.title ?? id)}</li>`).join('')}</ul>`
  let content = ''
  if (route.pageType === 'home') {
    content = `<h2>${t('Regions')}</h2>${catalog(maps.regions)}<h2>${t('Transitions')}</h2>${catalog(maps.transitions)}${image(`${baseUrl}/assets/img/homemap.webp`, t('Great Bear region overview map'))}`
  } else if (route.pageType === 'starting-locations') {
    content = `<p>${escapeHtml(translate('meta.startDescription', locale))}</p><ul>`
      + startingGroups.map(group => `<li>${link(`/starting-locations/${group.mode}/${group.region}/`, `${t(group.title)}: ${t(group.mode)} (${group.starting_locations.length} ${t('Starting locations').toLowerCase()})`)}</li>`).join('') + '</ul>'
  } else if (route.pageType === 'starting-region') {
    const group = startingGroups.find(group => group.mode === route.modeId && group.region === route.regionId)
    content = (group?.starting_locations ?? []).map(location => {
      const label = `${t(route.title)} ${t(route.modeId)} ${t('Starting location').toLowerCase()} ${location.id}`
      const description = (location.description ?? t('Match the opening screenshot to the corresponding map.'))
        .replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1')
      return `<section><h2>${t('Starting location')} ${location.id}</h2><p>${escapeHtml(description).replaceAll('\n', '<br />')}</p>`
        + (location.screenshot ? image(`${baseUrl}/${location.screenshot}`, `${label}: ${t('opening screenshot')}`) : '')
        + (location.map ? image(`${baseUrl}/${location.map}`, `${label}: ${t('Map').toLowerCase()}`) : '') + '</section>'
    }).join('')
  } else if (route.pageType === 'about') {
    content = `<section><h2>${escapeHtml(t('about.gameTitle'))}</h2>`
      + `<p>${escapeHtml(t('about.gameDescription'))}</p><p>${escapeHtml(t('about.gameMaps'))}</p>`
      + `<p>${link('/maps/', 'Maps')} · ${link('/starting-locations/', 'Starting locations')} · <a href="https://www.thelongdark.com/survival-mode/">${escapeHtml(t('about.gameOfficial'))}</a></p></section>`
      + `<h2>${escapeHtml(t('Credits and map sources'))}</h2><p>${escapeHtml(t('about.ownership'))}</p>`
      + `<ul>${mapCredits.map(credit => `<li><a href="${escapeHtml(credit.url)}">${escapeHtml(credit.author)}: ${escapeHtml(credit.title)}</a></li>`).join('')}</ul>`
      + `<p>${escapeHtml(t('about.thanks'))} <a href="https://github.com/Elektronixx/TLD-Interactive-Map">TLD Interactive Map</a></p>`
      + `<h2>${escapeHtml(t('Disclaimer'))}</h2><p>${escapeHtml(t('about.disclaimer'))}</p>`
      + `<h2>${escapeHtml(t('Privacy'))}</h2><p>${escapeHtml(t('about.privacy'))}</p>`
      + `<h2>${escapeHtml(t('Feedback and contributions'))}</h2><p>${escapeHtml(t('about.feedback'))} <a href="https://github.com/onematchinterloper/unofficial_long_dark_maps">GitHub</a></p>`
  } else {
    const [regionId, locationId] = route.segments
    const region = maps.regions[regionId] ?? maps.transitions[regionId]
    const node = locationId ? region?.locations?.[locationId] : region
    content = Object.entries(node?.map ?? {}).filter(([, url]) => typeof url === 'string').map(([variant, url]) =>
      `<section><h2>${escapeHtml(t(variant))} ${t('Map').toLowerCase()}</h2>${image(url, `${t(route.title)}: ${t(variant)} ${t('Map').toLowerCase()}`)}</section>`,
    ).join('')
    if (locationId) content += `<p>${link(`/maps/region/${encodeURIComponent(regionId)}/`, `${t('Back to')} ${t(region.title)}`)}</p>`
    else {
      const submapLinks = [
        ...Object.entries(region?.locations ?? {}).map(([id, node]) => link(`/maps/region/${encodeURIComponent(regionId)}/${encodeURIComponent(id)}/`, node.title ?? id)),
        ...(region?.shortcuts ?? []).map(id => link(`/maps/region/${encodeURIComponent(id)}/`, maps.regions[id]?.title ?? maps.transitions[id]?.title ?? id)),
      ]
      if (submapLinks.length) content += `<h2>${t('Sub-maps')}</h2><ul>${submapLinks.map(item => `<li>${item}</li>`).join('')}</ul>`
    }
  }
  const switcher = `<nav aria-label="${escapeHtml(t('Language'))}">${locales.map(language => `<a lang="${language.id}" hreflang="${language.id}" href="${escapeHtml(baseUrl + localizedPath(route.canonicalPath ?? route.path, language.id))}"${language.id === locale ? ' aria-current="page"' : ''}><img class="tldLanguageFlag" src="${escapeHtml(baseUrl)}/assets/flags/${language.flag}.svg" alt="" aria-hidden="true" /> ${language.label}</a>`).join(' · ')}</nav>`
  return `${navigation}${switcher}${content}`
}
