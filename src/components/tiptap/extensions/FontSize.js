import { Extension } from '@tiptap/core'

export const FontSize = Extension.create({
  name: 'fontSize',

  addGlobalAttributes() {
    return [
      {
        types: ['textStyle'],
        attributes: {
          fontSize: {
            default: null,
            parseHTML: el => el.style.fontSize,
            renderHTML: attrs => {
              if (!attrs.fontSize) return {}
              return {
                style: `font-size: ${attrs.fontSize}`,
              }
            },
          },
        },
      },
    ]
  },
})
