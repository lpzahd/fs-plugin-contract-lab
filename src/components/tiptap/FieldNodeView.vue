<template>
  <node-view-wrapper
    as="span"
    class="field-node-wrapper"
    :class="{ 
      'is-selected': selected, 
      'is-dragging': isDragging,
      'has-value': hasFieldValue,
      'has-underline': hasUnderline,
      'has-bold': hasBold
    }"
    @dragstart="handleDragStart"
    @dragend="handleDragEnd"
    @click="handleClick"
  >
    <span 
      class="field-node-content"
      :draggable="!hasFieldValue"
    >
      <el-icon v-if="!hasFieldValue" class="field-icon"><DataAnalysis /></el-icon>
      <span class="field-name">{{ displayText }}</span>
    </span>
  </node-view-wrapper>
</template>

<script setup>
import { ref, computed } from 'vue'
import { nodeViewProps, NodeViewWrapper } from '@tiptap/vue-3'
import { DataAnalysis } from '@element-plus/icons-vue'

const props = defineProps(nodeViewProps)

const isDragging = ref(false)

const selected = computed(() => props.selected)

// 判断是否有字段值
const hasFieldValue = computed(() => {
  return Boolean(props.node.attrs.fieldValue)
})

// 判断是否有加粗标记
const hasBold = computed(() => {
  return props.node.marks.some(mark => mark.type.name === 'bold')
})

// 获取下划线属性
const underline = computed(() => {
  return props.node.attrs.underline || false
})

// 判断是否显示下划线
const hasUnderline = computed(() => {
  return underline.value && hasFieldValue.value
})

// 计算显示的文本，优先使用 fieldValue，如果没有则使用 fieldName
const displayText = computed(() => {
  return props.node.attrs.fieldValue || props.node.attrs.fieldName
})

const handleClick = (event) => {
  event.stopPropagation()
  props.editor.commands.focus()
  const pos = props.getPos()
  console.log('FieldNodeView: 点击字段节点, pos:', pos, 'fieldName:', props.node.attrs.fieldName)
  props.editor.commands.setNodeSelection(pos)
}

const handleDragStart = (event) => {
  // 如果有字段值，不允许拖拽
  if (hasFieldValue.value) {
    event.preventDefault()
    return
  }
  
  isDragging.value = true
  
  // 设置拖拽数据
  const fieldData = {
    type: 'internalField',
    fieldId: props.node.attrs.fieldId,
    fieldName: props.node.attrs.fieldName,
    fieldType: props.node.attrs.fieldType,
    from: props.getPos(),
  }
  
  event.dataTransfer.setData('application/json', JSON.stringify(fieldData))
  event.dataTransfer.effectAllowed = 'move'
  
  // 通知父组件开始拖拽
  const editorElement = props.editor.view.dom.closest('.field-text-editor, .table-editor')
  if (editorElement) {
    editorElement.dispatchEvent(new CustomEvent('field-drag-start', {
      detail: fieldData,
      bubbles: true,
    }))
  }
}

const handleDragEnd = () => {
  isDragging.value = false
  
  // 通知父组件结束拖拽
  const editorElement = props.editor.view.dom.closest('.field-text-editor, .table-editor')
  if (editorElement) {
    editorElement.dispatchEvent(new CustomEvent('field-drag-end', {
      bubbles: true,
    }))
  }
}
</script>

<style scoped>
.field-node-wrapper {
  position: relative;
  display: inline-flex;
  align-items: center;
  vertical-align: middle;
  margin: 0 2px;
  cursor: pointer;
  user-select: none;
}

.field-node-content {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px;
  background: linear-gradient(135deg, #f0f7ff 0%, #e3f2fd 100%);
  border: 1px solid #bbdefb;
  border-radius: 3px;
  font-size: inherit;
  color: #1976d2;
  transition: all 0.2s ease;
  white-space: nowrap;
}

/* 有值时的样式：更简洁，像普通文本 */
.field-node-wrapper.has-value .field-node-content {
  background: transparent;
  border: none;
  padding: 0;
  gap: 0;
  color: inherit;
  font-weight: normal;
}

/* 有下划线时的样式 */
.field-node-wrapper.has-underline .field-node-content .field-name {
  text-decoration: underline;
}

.field-node-wrapper.has-value .field-icon {
  display: none;
}

.field-node-wrapper:hover .field-node-content {
  background: linear-gradient(135deg, #e3f2fd 0%, #bbdefb 100%);
  border-color: #90caf9;
  box-shadow: 0 1px 3px rgba(33, 150, 243, 0.15);
}

/* 有值时不显示悬停效果 */
.field-node-wrapper.has-value:hover .field-node-content {
  background: transparent;
  border: none;
  box-shadow: none;
}

.field-node-wrapper.is-selected .field-node-content {
  background: linear-gradient(135deg, #bbdefb 0%, #90caf9 100%);
  border-color: #64b5f6;
  box-shadow: 0 0 0 1px rgba(33, 150, 243, 0.2);
}

/* 有值时不显示选中效果 */
.field-node-wrapper.has-value.is-selected .field-node-content {
  background: transparent;
  border: none;
  box-shadow: none;
}

.field-node-wrapper.is-dragging .field-node-content {
  opacity: 0.5;
}

.field-icon {
  font-size: 12px;
  color: #1976d2;
}

.field-name {
  font-weight: 400;
}

/* 加粗样式 */
.field-node-wrapper.has-bold .field-node-content .field-name {
  font-weight: 700 !important;
}
</style>
