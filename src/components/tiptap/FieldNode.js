import { Node, mergeAttributes } from '@tiptap/core'
import { VueNodeViewRenderer } from '@tiptap/vue-3'
import FieldNodeView from './FieldNodeView.vue'

/**
 * 字段节点扩展 - 用于在富文本中嵌入字段组件
 * 字段组件被视为原子节点，不可拆分，随文本流自动换行
 */
export const FieldNode = Node.create({
  name: 'fieldNode',

  group: 'inline',

  inline: true,

  atom: false,

  selectable: true,

  draggable: false,

  marks: 'bold underline',

  addAttributes() {
    return {
      fieldId: {
        default: null,
      },
      fieldName: {
        default: '',
      },
      fieldType: {
        default: 'text',
      },
      fieldValue: {
        default: '',
      },
      underline: {
        default: false,
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-field-node]',
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes({ 'data-field-node': '' }, HTMLAttributes)]
  },

  addNodeView() {
    return VueNodeViewRenderer(FieldNodeView)
  },

  addCommands() {
    return {
      insertField: (fieldData) => ({ chain, editor }) => {
        const { fieldId, fieldName, fieldType } = fieldData
        
        return chain()
          .insertContent({
            type: this.name,
            attrs: {
              fieldId,
              fieldName,
              fieldType,
            },
          })
          .run()
      },
      
      deleteField: () => ({ chain, editor }) => {
        const { from, to } = editor.state.selection
        return chain()
          .deleteRange({ from, to })
          .run()
      },
    }
  },

  addKeyboardShortcuts() {
    return {
      Backspace: ({ editor }) => {
        const { selection } = editor.state
        const { empty, anchor, $anchor } = selection
        
        // 检查是否选中了字段节点
        if (!$anchor.parent.type.isTextblock) return false
        
        // 检查光标是否在字段节点前
        const nodeBefore = $anchor.nodeBefore
        if (nodeBefore && nodeBefore.type.name === this.name) {
          return editor
            .chain()
            .deleteRange({ from: anchor - 1, to: anchor })
            .run()
        }
        
        // 检查是否选中了整个字段节点
        if (!empty) {
          const { from, to } = selection
          const node = editor.state.doc.nodeAt(from)
          if (node && node.type.name === this.name) {
            return editor
              .chain()
              .deleteRange({ from, to })
              .run()
          }
        }
        
        return false
      },
      Delete: ({ editor }) => {
        const { selection } = editor.state
        const { empty, anchor, $anchor } = selection
        
        // 检查是否选中了字段节点
        if (!$anchor.parent.type.isTextblock) return false
        
        // 检查光标是否在字段节点后
        const nodeAfter = $anchor.nodeAfter
        if (nodeAfter && nodeAfter.type.name === this.name) {
          return editor
            .chain()
            .deleteRange({ from: anchor, to: anchor + 1 })
            .run()
        }
        
        // 检查是否选中了整个字段节点
        if (!empty) {
          const { from, to } = selection
          const node = editor.state.doc.nodeAt(from)
          if (node && node.type.name === this.name) {
            return editor
              .chain()
              .deleteRange({ from, to })
              .run()
          }
        }
        
        return false
      },
    }
  },
})

export default FieldNode
