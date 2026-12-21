import React from 'react'
import {
  defineField,
  insert,
  set,
  setIfMissing,
  useFormValue,
  type ObjectInputProps,
  type DocumentDefinition,
  type SchemaTypeDefinition,
} from 'sanity'
import {Editor} from './Editor'
import {pc, record, fingerprint, inspect} from './fields'

function TranslationInput(props: ObjectInputProps) {
  const doc = record(useFormValue([]))
  const init = () => setIfMissing({_type: 'object'})
  return (
    <Editor
      doc={doc}
      readOnly={props.readOnly}
      edit={({field, path, key}, value) => {
        const patch =
          path === field
            ? [set(value, [field])]
            : key
              ? [set(value, [field, {_key: key}, 'value'])]
              : [
                  setIfMissing([], [field]),
                  insert(
                    [{_type: 'object', _key: fingerprint(path), sourcePath: path, value}],
                    'after',
                    [field, -1],
                  ),
                ]
        props.onChange([init(), ...patch, set('draft', ['status'])])
      }}
      changeStatus={(control) =>
        props.onChange([init(), ...Object.entries(control).map(([k, v]) => set(v, [k]))])
      }
    />
  )
}

function ruField(name: string) {
  return defineField({
    name: 'ru',
    title: 'Перевод на русский',
    type: 'object',
    group: 'ru',
    components: {input: TranslationInput},
    validation: (rule) =>
      rule
        .custom((value, context) => {
          if (!value) return true
          const result = inspect(record(context.document))
          return result.status === 'stale'
            ? 'Перевод устарел. Проверьте и одобрите заново.'
            : result.missing.length
              ? result.missing.join(', ')
              : true
        })
        .warning(),
    fields: [
      defineField({name: 'status', type: 'string', title: 'Состояние'}),
      defineField({name: 'sourceHash', type: 'string', title: 'Версия исходника'}),
      defineField({name: 'translationHash', type: 'string', title: 'Версия перевода'}),
      ...Object.entries(pc[name]).map(([field, kind]) =>
        kind === true
          ? defineField({name: field, type: field === 'shortTagline' ? 'string' : 'text'})
          : defineField({
              name: field,
              type: 'array',
              of: [
                {
                  type: 'object',
                  fields: [
                    {name: 'sourcePath', type: 'string', readOnly: true},
                    {name: 'value', type: 'text'},
                  ],
                },
              ],
            }),
      ),
    ],
  })
}

export function bilingual(schema: SchemaTypeDefinition): SchemaTypeDefinition {
  if (schema.type !== 'document' || !Object.hasOwn(pc, schema.name)) return schema
  const doc = schema as DocumentDefinition
  // Сохраняем прежние тематические вкладки, fieldsets, валидацию и начальные значения.
  return {
    ...doc,
    groups: [
      {name: 'ua', title: 'UA', default: true},
      {name: 'ru', title: 'RU'},
      ...(doc.groups ?? []).map((g) => ({...g, default: false})),
    ],
    fields: [
      ...doc.fields.map((f) => ({
        ...f,
        group: ['ua', ...(Array.isArray(f.group) ? f.group : f.group ? [f.group] : [])],
      })),
      ruField(doc.name),
    ],
  } as DocumentDefinition
}
