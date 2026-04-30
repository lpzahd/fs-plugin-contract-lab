import TableHeader from '@tiptap/extension-table-header'

export const CustomTableHeader = TableHeader.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      align: {
        default: 'left',
        parseHTML: el => el.style.textAlign || 'left',
        renderHTML: attrs => {
          return attrs.align
            ? { style: `text-align: ${attrs.align}` }
            : {}
        },
      },
    }
  },
})
