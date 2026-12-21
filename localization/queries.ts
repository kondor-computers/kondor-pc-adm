import {pc, devices} from './fields'

// Только разрешённые поля, без пользовательских отзывов, контактных данных и служебных записей.
const identity = '_id,_type,_rev,slug'
const shared: Record<string, string> = {
  build: 'status,includedBenefits[]{_ref},availableAddons[]{_key,addon{_ref}}',
  buildAddon: 'isActive',
  game: 'enabled',
  page: 'pathPrefix,publishedAt,expiresAt',
  blogPost: 'author{_ref}',
  homePcTasksSection: 'items[]{_key,name,games[]{_ref}}',
  item: 'cat{_ref},badge{_ref},preorder,outOfStock',
  category: 'pos,items[]{_ref}',
}
function projection(types: typeof pc, device: boolean) {
  return (
    '*[_type in ' +
    JSON.stringify(Object.keys(types)) +
    ' && !(_id in path("drafts.**")) && !(_id in path("versions.**"))]{' +
    identity +
    ',' +
    Object.entries(types)
      .map(([name, shape]) => {
        const fields = Object.entries(shape).flatMap(([key, kind]) => {
          if (name === 'homePcTasksSection' && key === 'items') return []
          if (device && kind === true) return [key, key + 'Ru']
          return [key]
        })
        return (
          '_type == "' +
          name +
          '" => {' +
          [shared[name], ...fields, device ? '' : 'ru'].filter(Boolean).join(',') +
          '}'
        )
      })
      .join(',') +
    '}'
  )
}
// Отдельные чтения двух источников. В локальном режиме сетевых вызовов нет.
export const pcQuery = projection(pc, false)
export const devicesQuery = projection(devices, true)
