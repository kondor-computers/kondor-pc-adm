import {getCliClient} from 'sanity/cli'
const projectId = 'if6dzz62'
const client = getCliClient({
  projectId,
  dataset: 'staging',
  apiVersion: '2025-02-19',
  useCdn: false,
})
async function inspect() {
  const hooks = await client.request({uri: '/hooks/projects/' + projectId, method: 'GET'})
  console.log(
    'Hooks',
    hooks.map(({dataset, isDisabled, includeDrafts}) => ({dataset, isDisabled, includeDrafts})),
  )
  const cors = await client.request({uri: '/projects/' + projectId + '/cors', method: 'GET'})
  console.log(
    'Local CORS',
    cors
      .filter(({origin}) => /localhost|127\.0\.0\.1|^\*$/.test(origin))
      .map(({origin, allowCredentials}) => ({origin, allowCredentials})),
  )
  console.log(
    'Datasets',
    (await client.datasets.list()).map(({name, aclMode}) => ({name, aclMode})),
  )
  console.log(
    'Staging',
    await client.fetch(
      '{"types":array::unique(*[]._type),"drafts":count(*[_id in path("drafts.**")]),"total":count(*)}',
      {},
      {perspective: 'raw'},
    ),
  )
  const stacks = await client
    .withConfig({apiVersion: 'X', useProjectHostname: false})
    .request({
      uri: '/blueprints/stacks',
      method: 'GET',
      headers: {'X-Sanity-Scope-Type': 'project', 'X-Sanity-Scope-Id': projectId},
    })
  console.log('Blueprints', Array.isArray(stacks) ? stacks.length : Object.keys(stacks))
  const summary = await client.fetch(
    '{"published":count(*[!(_type in ["system.group","system.retention","sanity.imageAsset"]) && !(_id in path("drafts.**"))]),"images":count(*[_type=="sanity.imageAsset"]),"pc":count(*[_type=="build" && _id in path("drafts.**")]),"blog":count(*[_type=="blogPost" && _id in path("drafts.**")])}',
    {},
    {perspective: 'raw'},
  )
  console.log('Content', summary)
  if (
    !Array.isArray(stacks) ||
    stacks.length ||
    hooks.some((h) => h.dataset !== 'production') ||
    summary.published
  ) {
    throw Error('Проверьте изоляцию staging')
  }
}
inspect().catch((e) => {
  console.error(e.statusCode, e.message.slice(0, 120))
  process.exitCode = 1
})
