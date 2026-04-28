<template>
  <div
    ref="editorContainerRef"
    class="field-text-editor"
    :class="{ 'is-editable': editable, 'is-dragging-over': isDraggingOver }"
    @dragover="handleDragOver"
    @dragenter="handleDragEnter"
    @dragleave="handleDragLeave"
    @drop="handleDrop"
    @field-node-click="handleFieldNodeClick"
  >
    <editor-content :editor="editor" class="editor-content" />
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { Editor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import FieldNode from './FieldNode'
import { ElMessage } from 'element-plus'
import { FieldType } from '../../config/tableConfig'

const props = defineProps({
  modelValue: {
    type: Object,
    default: () => ({
      type: 'doc',
      content: [{ type: 'paragraph', content: [] }],
    }),
  },
  editable: {
    type: Boolean,
    default: true,
  },
})

const emit = defineEmits(['update:modelValue', 'field-inserted', 'field-deleted', 'field-node-click'])

const editor = ref(null)
const isDraggingOver = ref(false)
const draggedField = ref(null)

// 初始化编辑器
onMounted(() => {
  editor.value = new Editor({
    extensions: [
      StarterKit.configure({
        heading: false,
        bulletList: false,
        orderedList: false,
        listItem: false,
        blockquote: false,
        codeBlock: false,
        horizontalRule: false,
        hardBreak: false,
      }),
      Underline,
      FieldNode,
    ],
    content: props.modelValue,
    editable: props.editable,
    onUpdate: ({ editor }) => {
      const json = editor.getJSON()
      emit('update:modelValue', json)
    },
    onSelectionUpdate: ({ editor }) => {
      // 选区更新时检查是否选中了字段节点
      const { selection } = editor.state
      // 检查是否是节点选择
      if (selection.node) {
        const node = selection.node
        if (node.type.name === 'fieldNode') {
          const pos = editor.state.selection.from
          console.log('FieldTextEditor: 检测到字段节点选中:', node.attrs.fieldName)
          emit('field-node-click', {
            node: node,
            pos: pos,
            attrs: node.attrs,
            editor: editor
          })
        }
      }
    },
  })

  // 监听字段拖拽事件
  const editorElement = document.querySelector('.field-text-editor')
  if (editorElement) {
    editorElement.addEventListener('field-drag-start', handleFieldDragStart)
    editorElement.addEventListener('field-drag-end', handleFieldDragEnd)
  }
})

onBeforeUnmount(() => {
  // 移除事件监听
  const editorElement = document.querySelector('.field-text-editor')
  if (editorElement) {
    editorElement.removeEventListener('field-drag-start', handleFieldDragStart)
    editorElement.removeEventListener('field-drag-end', handleFieldDragEnd)
  }

  if (editor.value) {
    editor.value.destroy()
  }
})

// 监听 editable 变化
watch(() => props.editable, (newValue) => {
  if (editor.value) {
    editor.value.setEditable(newValue)
  }
})

// 监听 modelValue 变化（用于外部更新）
watch(() => props.modelValue, (newValue) => {
  if (editor.value && JSON.stringify(newValue) !== JSON.stringify(editor.value.getJSON())) {
    editor.value.commands.setContent(newValue, false)
  }
}, { deep: true })

// 处理字段拖拽开始
const handleFieldDragStart = (event) => {
  draggedField.value = event.detail
}

// 处理字段拖拽结束
const handleFieldDragEnd = () => {
  draggedField.value = null
  isDraggingOver.value = false
}

// 处理拖拽悬停
const handleDragOver = (event) => {
  if (!props.editable) return
  
  event.preventDefault()
  event.stopPropagation()
  
  // 检查是否是字段拖拽
  isDraggingOver.value = true
  event.dataTransfer.dropEffect = 'move'
}

// 处理拖拽进入
const handleDragEnter = (event) => {
  if (!props.editable) return
  
  event.preventDefault()
  event.stopPropagation()
  
  isDraggingOver.value = true
}

// 处理拖拽离开
const handleDragLeave = (event) => {
  // 检查是否真的离开了编辑器区域
  const rect = event.currentTarget.getBoundingClientRect()
  const x = event.clientX
  const y = event.clientY
  
  if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
    isDraggingOver.value = false
  }
}

// 处理放置
const handleDrop = (event) => {
  if (!props.editable || !editor.value) return
  
  event.preventDefault()
  event.stopPropagation()
  
  isDraggingOver.value = false
  
  const fieldData = event.dataTransfer.getData('application/json')
  if (!fieldData) return
  
  try {
    const data = JSON.parse(fieldData)
    
    // 计算放置位置
    const editorView = editor.value.view
    const coords = { left: event.clientX, top: event.clientY }
    const pos = editorView.posAtCoords(coords)
    
    if (pos) {
      // 确保编辑器获得焦点
      editor.value.commands.focus()
      
      if (data.type === 'field') {
        // 从侧边栏拖入的新字段
        // 不允许图片字段拖入到字段文本容器中
        if (data.field.type === FieldType.Attachment) {
          ElMessage.warning('字段文本容器不支持图片字段')
          return
        }
        insertFieldAtPosition(pos.pos, {
          fieldId: data.field.id,
          fieldName: data.field.name,
          fieldType: data.field.type,
        })
        emit('field-inserted', data.field)
      } else if (data.type === 'internalField') {
        // 内部拖拽重排
        // 不允许图片字段在内部重排
        if (data.fieldType === FieldType.Attachment) {
          ElMessage.warning('字段文本容器不支持图片字段')
          return
        }
        moveField(data.from, pos.pos)
      }
    }
  } catch (e) {
    console.error('处理放置失败:', e)
  }
  
  // 清除拖拽状态
  draggedField.value = null
}

// 在指定位置插入字段
const insertFieldAtPosition = (pos, fieldData) => {
  if (!editor.value) return
  
  editor.value
    .chain()
    .focus()
    .insertContentAt(pos, {
      type: 'fieldNode',
      attrs: {
        fieldId: fieldData.fieldId,
        fieldName: fieldData.fieldName,
        fieldType: fieldData.fieldType,
      },
    })
    .run()
}

// 移动字段（内部重排）
const moveField = (from, to) => {
  if (!editor.value || from === to) return
  
  const { state, view } = editor.value
  const { doc } = state
  
  // 获取源位置的节点
  const node = doc.nodeAt(from)
  if (!node || node.type.name !== 'fieldNode') return
  
  // 计算新位置（如果目标位置在删除节点之后，需要调整）
  const adjustedTo = to > from ? to - node.nodeSize : to
  
  // 使用事务同时处理删除和插入
  const tr = state.tr
  tr.delete(from, from + node.nodeSize)
  tr.insert(adjustedTo, node)
  
  view.dispatch(tr)
}

// 暴露方法给父组件
const insertField = (fieldData) => {
  if (!editor.value) return
  
  editor.value
    .chain()
    .focus()
    .insertField(fieldData)
    .run()
}

const getContent = () => {
  return editor.value ? editor.value.getJSON() : null
}

const getText = () => {
  return editor.value ? editor.value.getText() : ''
}

const getHTML = () => {
  return editor.value ? editor.value.getHTML() : ''
}

defineExpose({
  insertField,
  getContent,
  getText,
  getHTML,
  editor,
})
</script>

<style scoped>
.field-text-editor {
  width: 100%;
  height: 100%;
  padding: 8px;
  box-sizing: border-box;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 4px;
  transition: all 0.3s ease;
  overflow: auto;
  font-size: inherit;
}

.field-text-editor.is-editable {
  border-color: #e0e0e0;
}

.field-text-editor.is-editable:hover {
  border-color: #c0c0c0;
}

.field-text-editor.is-dragging-over {
  border-color: #409eff;
  background: #f0f7ff;
  box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.2);
}

.editor-content {
  width: 100%;
  height: 100%;
  outline: none;
}

.editor-content :deep(.ProseMirror) {
  width: 100%;
  height: 100%;
  outline: none;
  line-height: 1.6;
  color: #333;
  font-size: inherit;
}

.editor-content :deep(.ProseMirror p) {
  margin: 0;
  min-height: 1.6em;
}

.editor-content :deep(.ProseMirror-focused) {
  outline: none;
}

/* 选中字段节点时的样式 */
.editor-content :deep(.ProseMirror-selectednode) {
  outline: none;
}
</style>
