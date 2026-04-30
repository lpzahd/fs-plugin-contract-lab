<template>
  <div
    ref="editorContainerRef"
    class="table-editor"
    :class="{ 'is-editable': editable, 'is-dragging-over': isDraggingOver }"
    @dragover="handleDragOver"
    @dragenter="handleDragEnter"
    @dragleave="handleDragLeave"
    @drop="handleDrop"
    @contextmenu.prevent="handleContextMenu"
    @field-node-click="handleFieldNodeClick"
    @mousedown="handleColumnResizeStart"
  >
    <editor-content :editor="editor" class="editor-content" />
    
    <!-- 右键菜单 -->
    <Teleport to="body">
      <Transition name="fade">
        <div 
          v-if="contextMenuVisible" 
          class="context-menu"
          :style="contextMenuStyle"
        >
          <div class="context-menu-header">表格操作</div>
          <div class="context-menu-body">
            <div class="context-menu-item" @click="insertRowAbove">
              <el-icon class="menu-icon"><Plus /></el-icon>
              <span>在上方插入行</span>
            </div>
            <div class="context-menu-item" @click="insertRowBelow">
              <el-icon class="menu-icon"><Plus /></el-icon>
              <span>在下方插入行</span>
            </div>
            <div class="context-menu-item" @click="insertColumnLeft">
              <el-icon class="menu-icon"><Plus /></el-icon>
              <span>在左侧插入列</span>
            </div>
            <div class="context-menu-item" @click="insertColumnRight">
              <el-icon class="menu-icon"><Plus /></el-icon>
              <span>在右侧插入列</span>
            </div>
            <div class="context-menu-divider"></div>
            <div class="context-menu-item" @click="mergeCells">
              <el-icon class="menu-icon"><DataAnalysis /></el-icon>
              <span>合并单元格</span>
            </div>
            <div class="context-menu-item" @click="splitCell">
              <el-icon class="menu-icon"><Link /></el-icon>
              <span>拆分单元格</span>
            </div>
            <div class="context-menu-divider"></div>
            <div class="context-menu-item" @click="alignLeft">
              <el-icon class="menu-icon"><ArrowLeft /></el-icon>
              <span>左对齐</span>
            </div>
            <div class="context-menu-item" @click="alignCenter">
              <el-icon class="menu-icon"><Minus /></el-icon>
              <span>居中对齐</span>
            </div>
            <div class="context-menu-item" @click="alignRight">
              <el-icon class="menu-icon"><ArrowRight /></el-icon>
              <span>右对齐</span>
            </div>
            <div class="context-menu-divider"></div>
            <div class="context-menu-item" @click="toggleBold">
              <el-icon class="menu-icon"><DataAnalysis /></el-icon>
              <span>加粗</span>
            </div>
            <div class="context-menu-item has-submenu" @click.stop="showFontSizeMenu = !showFontSizeMenu">
              <el-icon class="menu-icon"><Link /></el-icon>
              <span>字体大小</span>
              <el-icon class="menu-arrow"><ArrowRight /></el-icon>
            </div>
            <div class="context-menu-divider"></div>
            <div class="context-menu-item danger" @click="deleteRow">
              <el-icon class="menu-icon"><Delete /></el-icon>
              <span>删除行</span>
            </div>
            <div class="context-menu-item danger" @click="deleteColumn">
              <el-icon class="menu-icon"><Delete /></el-icon>
              <span>删除列</span>
            </div>
            <!-- <div class="context-menu-item danger" @click="deleteTable">
              <el-icon class="menu-icon"><Delete /></el-icon>
              <span>删除表格</span>
            </div> -->
          </div>
          <div v-if="showFontSizeMenu" class="font-size-submenu">
            <div class="font-size-item" @click.stop="setFontSize('12px')" :style="{ fontSize: '12px' }">12px</div>
            <div class="font-size-item" @click.stop="setFontSize('14px')" :style="{ fontSize: '14px' }">14px</div>
            <div class="font-size-item" @click.stop="setFontSize('16px')" :style="{ fontSize: '16px' }">16px</div>
            <div class="font-size-item" @click.stop="setFontSize('18px')" :style="{ fontSize: '18px' }">18px</div>
            <div class="font-size-item" @click.stop="setFontSize('20px')" :style="{ fontSize: '20px' }">20px</div>
            <div class="font-size-item" @click.stop="setFontSize('24px')" :style="{ fontSize: '24px' }">24px</div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount, computed } from 'vue'
import { Editor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import { Table } from '@tiptap/extension-table'
import { Plus, Delete, DataAnalysis, Link, ArrowLeft, ArrowRight, Minus } from '@element-plus/icons-vue'
import { CustomTableHeader } from './extensions/CustomTableHeader'
import { TableRow } from '@tiptap/extension-table-row'
import TextStyle from '@tiptap/extension-text-style'
import Bold from '@tiptap/extension-bold'
import { CustomTableCell } from './extensions/CustomTableCell'
import { FontSize } from './extensions/FontSize'
import FieldNode from './FieldNode'
import { FieldType } from '../../config/tableConfig'
import { ElMessage } from 'element-plus'

const props = defineProps({
  modelValue: {
    type: Object,
    default: () => ({
      type: 'doc',
      content: [],
    }),
  },
  editable: {
    type: Boolean,
    default: true,
  },
})

const emit = defineEmits(['update:modelValue', 'field-inserted', 'field-node-click'])

const editor = ref(null)
const isDraggingOver = ref(false)
const draggedField = ref(null)
const contextMenuVisible = ref(false)
const contextMenuPosition = ref({ x: 0, y: 0 })
const showFontSizeMenu = ref(false)

const contextMenuStyle = computed(() => ({
  left: `${contextMenuPosition.value.x}px`,
  top: `${contextMenuPosition.value.y}px`,
}))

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
      Table.configure({
        resizable: true,
        allowTableNodeSelection: true,
      }),
      TableRow,
      CustomTableHeader,
      CustomTableCell,
      TextStyle,
      FontSize,
      // Bold,
      FieldNode,
    ],
    content: props.modelValue,
    editable: props.editable,
    onUpdate: ({ editor }) => {
      const json = editor.getJSON()
      emit('update:modelValue', json)
    },
    onSelectionUpdate: ({ editor }) => {
      const { selection } = editor.state
      if (selection.node) {
        const node = selection.node
        if (node.type.name === 'fieldNode') {
          const pos = editor.state.selection.from
          console.log('TableEditor: 检测到字段节点选中:', node.attrs)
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

  const editorElement = document.querySelector('.table-editor')
  if (editorElement) {
    editorElement.addEventListener('field-drag-start', handleFieldDragStart)
    editorElement.addEventListener('field-drag-end', handleFieldDragEnd)
  }
})

onBeforeUnmount(() => {
  const editorElement = document.querySelector('.table-editor')
  if (editorElement) {
    editorElement.removeEventListener('field-drag-start', handleFieldDragStart)
    editorElement.removeEventListener('field-drag-end', handleFieldDragEnd)
  }

  if (editor.value) {
    editor.value.destroy()
  }
})

watch(() => props.editable, (newValue) => {
  if (editor.value) {
    editor.value.setEditable(newValue)
  }
})

watch(() => props.modelValue, (newValue) => {
  if (editor.value && JSON.stringify(newValue) !== JSON.stringify(editor.value.getJSON())) {
    editor.value.commands.setContent(newValue, false)
  }
}, { deep: true })

const handleFieldNodeClick = (detail) => {
  emit('field-node-click', detail)
}

const handleFieldDragStart = (event) => {
  draggedField.value = event.detail
}

const handleFieldDragEnd = () => {
  draggedField.value = null
  isDraggingOver.value = false
}

// 处理列宽拖拽开始，阻止事件冒泡
const handleColumnResizeStart = (event) => {
  if (event.target.classList.contains('column-resize-handle')) {
    event.stopPropagation()
  }
}

const handleDragOver = (event) => {
  if (!props.editable) return
  
  event.preventDefault()
  event.stopPropagation()
  
  isDraggingOver.value = true
  event.dataTransfer.dropEffect = 'move'
}

const handleDragEnter = (event) => {
  if (!props.editable) return
  
  event.preventDefault()
  event.stopPropagation()
}

const handleDragLeave = (event) => {
  event.preventDefault()
  event.stopPropagation()
  
  const rect = event.currentTarget.getBoundingClientRect()
  if (
    event.clientX <= rect.left ||
    event.clientX >= rect.right ||
    event.clientY <= rect.top ||
    event.clientY >= rect.bottom
  ) {
    isDraggingOver.value = false
  }
}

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
        // 不允许图片字段拖入到表格中
        if (data.field.type === FieldType.Attachment) {
          ElMessage.warning('表格不支持图片字段')
          return
        }
        editor.value.commands.insertContentAt(pos.pos, {
          type: 'fieldNode',
          attrs: {
            fieldId: data.field.id,
            fieldName: data.field.name,
            fieldType: data.field.type,
            underline: false,
          },
        })
        emit('field-inserted', data.field)
      } else if (data.type === 'internalField') {
        // 内部拖拽重排
        // 获取原位置并删除原位置的字段节点
        const from = data.from
        const node = editor.value.state.doc.nodeAt(from)
        if (node) {
          const to = from + node.nodeSize
          editor.value.commands.deleteRange({ from, to })
        }
        // 在新位置插入字段节点
        editor.value.commands.insertContentAt(pos.pos, {
          type: 'fieldNode',
          attrs: {
            fieldId: data.fieldId,
            fieldName: data.fieldName,
            fieldType: data.fieldType,
            underline: false,
          },
        })
      }
    }
  } catch (e) {
    console.error('TableEditor: 处理放置失败:', e)
  }
}

const handleContextMenu = (event) => {
  if (!props.editable) return
  
  // 计算菜单位置，避免超出视口
  const menuWidth = 180
  const menuHeight = 380 // 包含字体大小子菜单的最大高度
  
  let x = event.clientX
  let y = event.clientY
  
  // 检查右侧边界
  if (x + menuWidth > window.innerWidth) {
    x = window.innerWidth - menuWidth - 10
  }
  
  // 检查底部边界，如果超出则向上展开（菜单顶部对齐点击位置）
  if (y + menuHeight > window.innerHeight) {
    y = event.clientY - menuHeight
    // 确保不小于最小位置
    y = Math.max(10, y)
  }
  
  // 确保不小于最小位置
  x = Math.max(10, x)
  y = Math.max(10, y)
  
  contextMenuPosition.value = { x, y }
  contextMenuVisible.value = true
  
  document.addEventListener('click', closeContextMenu)
}

const closeContextMenu = () => {
  contextMenuVisible.value = false
  document.removeEventListener('click', closeContextMenu)
}

const insertRowAbove = () => {
  if (editor.value && editor.value.isActive('table')) {
    editor.value.chain().focus().addRowBefore().run()
  }
  closeContextMenu()
}

const insertRowBelow = () => {
  if (editor.value && editor.value.isActive('table')) {
    editor.value.chain().focus().addRowAfter().run()
  }
  closeContextMenu()
}

const insertColumnLeft = () => {
  if (editor.value && editor.value.isActive('table')) {
    editor.value.chain().focus().addColumnBefore().run()
  }
  closeContextMenu()
}

const insertColumnRight = () => {
  if (editor.value && editor.value.isActive('table')) {
    editor.value.chain().focus().addColumnAfter().run()
  }
  closeContextMenu()
}

const deleteRow = () => {
  if (editor.value && editor.value.isActive('table')) {
    editor.value.chain().focus().deleteRow().run()
  }
  closeContextMenu()
}

const deleteColumn = () => {
  if (editor.value && editor.value.isActive('table')) {
    editor.value.chain().focus().deleteColumn().run()
  }
  closeContextMenu()
}

// const deleteTable = () => {
//   if (editor.value && editor.value.isActive('table')) {
//     editor.value.chain().focus().deleteTable().run()
//   }
//   closeContextMenu()
// }

const mergeCells = () => {
  if (editor.value && editor.value.isActive('table')) {
    editor.value.chain().focus().mergeCells().run()
  }
  closeContextMenu()
}

const splitCell = () => {
  if (editor.value && editor.value.isActive('table')) {
    editor.value.chain().focus().splitCell().run()
  }
  closeContextMenu()
}

// 设置单元格对齐（同时支持 tableCell 和 tableHeader）
const setAlign = (align) => {
  if (editor.value && editor.value.isActive('table')) {
    editor.value.chain().focus()
      .updateAttributes('tableCell', { align })
      .updateAttributes('tableHeader', { align })
      .run()
  }
  closeContextMenu()
}

// 文本左对齐
const alignLeft = () => {
  setAlign('left')
}

// 文本居中对齐
const alignCenter = () => {
  setAlign('center')
}

// 文本右对齐
const alignRight = () => {
  setAlign('right')
}

// 切换加粗
const toggleBold = () => {
  if (editor.value) {
    const { selection } = editor.value.state
    const { $from, from, empty } = selection

    // 检查是否选中了单个 fieldNode
    if (!empty) {
      const node = $from.nodeAfter
      if (node && node.type.name === 'fieldNode') {
        // 检查是否已有 bold 标记
        const hasBold = node.marks.some(mark => mark.type.name === 'bold')
        const to = from + node.nodeSize
        
        if (hasBold) {
          // 移除 bold 标记
          editor.value.view.dispatch(
            editor.value.state.tr.removeMark(from, to, editor.value.schema.marks.bold)
          )
        } else {
          // 添加 bold 标记
          editor.value.view.dispatch(
            editor.value.state.tr.addMark(from, to, editor.value.schema.marks.bold.create())
          )
        }
        closeContextMenu()
        return
      }
    }

    // 默认行为
    editor.value.chain().focus().toggleBold().run()
  }
  closeContextMenu()
}

// 设置字体大小
const setFontSize = (size) => {
  if (editor.value) {
    editor.value.chain().focus()
      .setMark('textStyle', { fontSize: size })
      .run()
  }
  showFontSizeMenu.value = false
  closeContextMenu()
}
</script>

<style scoped>
.table-editor {
  width: 100%;
  height: 100%;
  min-height: 20px;
  padding: 8px;
  box-sizing: border-box;
  background: #fff;
  border: 1px solid transparent;
  position: relative;
  overflow: hidden;
}

.table-editor.is-editable {
  border-style: solid;
  border-color: #d9d9d9;
}

.table-editor.is-dragging-over {
  background-color: #e6f7ff;
  border-color: #1890ff;
}

.editor-content {
  width: 100%;
  height: 100%;
  min-height: 80px;
  outline: none;
}

.editor-content :deep(table) {
  border-collapse: collapse;
  width: 100%;
  margin: 4px 0;
  table-layout: fixed;
}
.editor-content :deep(th),
.editor-content :deep(td) {
  border: 1px solid #d9d9d9;
  padding: 12px 8px;
  min-width: 1em;
  box-sizing: border-box;
  vertical-align: top;
  position: relative;
}

.editor-content :deep(th) {
  background-color: #fafafa;
  font-weight: bold;
}

/* 加粗样式 */
.editor-content :deep(strong),
.editor-content :deep(b) {
  font-weight: 700 !important;
}

/* FieldNode 加粗样式 */
.editor-content :deep(.field-node-wrapper.has-bold .field-node-content .field-name) {
  font-weight: 700 !important;
}

.editor-content :deep(td) {
  background-color: #fff;
}

/* 列宽拖拽手柄 */
.editor-content :deep(.column-resize-handle) {
  position: absolute;
  right: -2px;
  top: 0;
  bottom: -2px;
  width: 4px;
  cursor: col-resize;
  pointer-events: none;
  background-color: #409eff;
  z-index: 10;
  opacity: 0;
}

.editor-content :deep(.column-resize-handle:hover) {
  opacity: 1;
}

.editor-content :deep(.column-resize-handle.dragging) {
  background-color: #409eff;
  opacity: 1;
  width: 2px;
}

/* 鼠标悬停在单元格上时显示拖拽手柄 */
.editor-content :deep(td:hover .column-resize-handle),
.editor-content :deep(th:hover .column-resize-handle) {
  opacity: 0.5;
}

.editor-content :deep(td:hover .column-resize-handle:hover),
.editor-content :deep(th:hover .column-resize-handle:hover) {
  opacity: 1;
}

/* 多选单元格样式 */
.editor-content :deep(th.selected, td.selected) {
  background-color: #e6f7ff !important;
}

.editor-content :deep(th.cell-selected-start, td.cell-selected-start) {
  background-color: #91caff !important;
}

.editor-content :deep(th.cell-selected-end, td.cell-selected-end) {
  background-color: #91caff !important;
}

/* 单元格选中高亮 */
.editor-content :deep(.selectedCell) {
  background-color: #e6f7ff !important;
}

/* 表格节点选中样式 */
.editor-content :deep(.tableNodeSelected) {
  outline: 2px solid #409eff;
  outline-offset: 2px;
}

/* 拖拽列宽时的样式 */
.editor-content :deep(.column-resizing) {
  cursor: col-resize;
}

.editor-content :deep(.column-resizing td),
.editor-content :deep(.column-resizing th) {
  cursor: col-resize;
}

.context-menu {
  position: fixed;
  z-index: 9999;
  background: #fff;
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
  min-width: 180px;
  overflow: visible;
}

.context-menu-header {
  padding: 10px 14px;
  background: linear-gradient(135deg, #409eff 0%, #67c23a 100%);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
}

.context-menu-body {
  padding: 4px 0;
}

.context-menu-item {
  display: flex;
  align-items: center;
  padding: 8px 14px;
  cursor: pointer;
  font-size: 13px;
  color: #303133;
  transition: all 0.2s ease;
}

.context-menu-item:hover {
  background-color: #f5f7fa;
}

.context-menu-item.danger {
  color: #f56c6c;
}

.context-menu-item.danger:hover {
  background-color: #fef0f0;
}

.context-menu-item .menu-icon {
  margin-right: 8px;
  font-size: 14px;
}

.context-menu-divider {
  height: 1px;
  background-color: #e4e7ed;
  margin: 6px 0;
}

.context-menu-item .menu-arrow {
  margin-left: auto;
  font-size: 12px;
  color: #909399;
}

.font-size-submenu {
  position: absolute;
  left: 100%;
  top: 50%;
  transform: translateY(20%);
  padding: 4px 0;
  background-color: #fff;
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
  min-width: 100px;
  z-index: 10000;
}

.font-size-item {
  padding: 6px 20px;
  font-size: 13px;
  color: #303133;
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.font-size-item:hover {
  background-color: #e6f7ff;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: scale(0.95) translateY(-5px);
}

</style>
