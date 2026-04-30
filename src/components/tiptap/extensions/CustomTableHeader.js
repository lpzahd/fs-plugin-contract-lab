import TableHeader from '@tiptap/extension-table-header'

export const CustomTableHeader = TableHeader.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      align: {
        default: 'center',
        parseHTML: el => el.style.textAlign || 'center',
        renderHTML: attrs => {
          return attrs.align
            ? { style: `text-align: ${attrs.align}` }
            : {}
        },
      },
    }
  },
})
