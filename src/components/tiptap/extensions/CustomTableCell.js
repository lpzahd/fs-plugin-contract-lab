import TableCell from '@tiptap/extension-table-cell'

export const CustomTableCell = TableCell.extend({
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
