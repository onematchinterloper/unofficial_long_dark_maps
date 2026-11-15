import { locales } from './localization.mjs'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import MapPage from './MapPage'
import { canonicalPath } from './canonical-path.mjs'

function LegacyRedirect() {
  const location = useLocation()
  return <Navigate to={`${canonicalPath(location.pathname)}${location.search}${location.hash}`} replace />
}

export function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        <Route path="/" element={<LegacyRedirect />} />
        {locales.filter(language => language.prefix).flatMap(({ id, prefix }) => [
          <Route key={`${id}-root`} path={prefix} element={<Navigate to={`${prefix}/maps`} replace />} />,
          ...['/maps', '/maps/region/:regionId', '/maps/region/:regionId/:locationId', '/starting-locations', '/starting-locations/:modeId/:regionId', '/starting-locations/:modeId/:regionId/:locationId', '/about'].map(path =>
            <Route key={`${id}${path}`} path={`${prefix}${path}`} element={<MapPage />} />),
        ])}
        <Route path="/maps" element={<MapPage />} />
        <Route path="/maps/region/:regionId" element={<MapPage />} />
        <Route path="/maps/region/:regionId/:locationId" element={<MapPage />} />
        <Route path="/starting-locations" element={<MapPage />} />
        <Route path="/starting-locations/:modeId/:regionId" element={<MapPage />} />
        <Route path="/starting-locations/:modeId/:regionId/:locationId" element={<MapPage />} />
        {/* Previous starting-location URLs remain readable. */}
        <Route path="/starting-locations/region/:regionId" element={<LegacyRedirect />} />
        <Route path="/starting-locations/region/:regionId/:locationId" element={<LegacyRedirect />} />
        <Route path="/about" element={<MapPage />} />
        {/* Legacy map URLs remain readable for old bookmarks. */}
        <Route path="/region/:regionId" element={<LegacyRedirect />} />
        <Route path="/region/:regionId/:locationId" element={<LegacyRedirect />} />
        <Route path="*" element={<Navigate to="/maps" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
