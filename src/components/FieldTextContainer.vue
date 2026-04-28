<template>
  <div
    class="field-text-container"
    :class="{ 'is-selected': isSelected && editable, 'is-editable': editable }"
    :style="containerStyle"
    @mousedown.stop="handleMouseDown"
    @click.stop="handleClick"
  >
    <div class="editor-wrapper">
      <FieldTextEditor
        ref="editorRef"
        v-model="content"
        :editable="editable"
        @field-inserted="handleFieldInserted"
        @field-deleted="handleFieldDeleted"
        @field-node-click="handleFieldNodeClick"
      />
    </div>
    
    <div v-if="isSelected && editable" class="component-actions">
      <div class="delete-button" @click.stop="deleteComponent">
        <el-icon><Delete /></el-icon>
      </div>
    </div>
    
    <div v-if="isSelected && editable" class="resize-handles">
      <div class="resize-handle top-left" @mousedown.stop="startResize('top-left', $event)"></div>
      <div class="resize-handle top-right" @mousedown.stop="startResize('top-right', $event)"></div>
      <div class="resize-handle bottom-left" @mousedown.stop="startResize('bottom-left', $event)"></div>
      <div class="resize-handle bottom-right" @mousedown.stop="startResize('bottom-right', $event)"></div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { Delete } from '@element-plus/icons-vue'
import FieldTextEditor from './tiptap/FieldTextEditor.vue'

const props = defineProps({
  component: {
    type: Object,
    required: true,
  },
  isSelected: {
    type: Boolean,
    default: false,
  },
  editable: {
    type: Boolean,
    default: true,
  },
  pageScale: {
    type: Number,
    default: 1,
  },
})

const emit = defineEmits(['select', 'update', 'delete', 'field-node-click'])

const editorRef = ref(null)
const isDragging = ref(false)
const dragStart = ref({ x: 0, y: 0 })
const isResizing = ref(false)
const resizeStart = ref({ x: 0, y: 0, width: 0, height: 0, left: 0, top: 0 })
const resizeDirection = ref('')

const A4_WIDTH = 794
const A4_HEIGHT = 1123

// 默认内容
const defaultContent = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [],
    },
  ],
}

// 内容数据
const content = computed({
  get() {
    return props.component.content || defaultContent
  },
  set(value) {
    emit('update', props.component.id, { content: value })
  },
})

// 容器样式
const containerStyle = computed(() => ({
  left: `${props.component.x * props.pageScale}px`,
  top: `${props.component.y * props.pageScale}px`,
  width: `${props.component.width * props.pageScale}px`,
  height: `${props.component.height * props.pageScale}px`,
  fontSize: `${(props.component.fontSize || 14) * props.pageScale}px`,
  fontWeight: props.component.fontWeight || 'normal',
  textAlign: props.component.textAlign || 'left',
}))

// 监听内容变化，同步更新
watch(content, (newValue) => {
  // 内容变化时自动更新
}, { deep: true })

// 鼠标按下处理
const handleMouseDown = (e) => {
  if (!props.editable) return
  
  // 如果点击的是编辑器内部，不触发拖拽
  if (e.target.closest('.field-text-editor')) {
    return
  }
  
  dragStart.value = {
    x: e.clientX,
    y: e.clientY,
    componentX: props.component.x,
    componentY: props.component.y,
  }
  isDragging.value = false
  
  document.addEventListener('mousemove', handleMouseMove)
  document.addEventListener('mouseup', handleMouseUp)
}

// 鼠标移动处理
const handleMouseMove = (e) => {
  const deltaX = Math.abs(e.clientX - dragStart.value.x)
  const deltaY = Math.abs(e.clientY - dragStart.value.y)
  
  if (deltaX > 5 || deltaY > 5) {
    isDragging.value = true
    
    // 计算鼠标在屏幕坐标系中的移动距离
    const screenDeltaX = e.clientX - dragStart.value.x
    const screenDeltaY = e.clientY - dragStart.value.y
    
    // 将屏幕坐标系的移动距离转换为A4页面坐标系的移动距离
    const a4DeltaX = screenDeltaX / props.pageScale
    const a4DeltaY = screenDeltaY / props.pageScale
    
    // 计算新的组件位置
    let newX = dragStart.value.componentX + a4DeltaX
    let newY = dragStart.value.componentY + a4DeltaY
    
    newX = Math.max(0, Math.min(newX, A4_WIDTH - props.component.width))
    newY = Math.max(0, Math.min(newY, A4_HEIGHT - props.component.height))
    
    emit('update', props.component.id, { x: newX, y: newY })
  }
}

// 鼠标释放处理
const handleMouseUp = (e) => {
  const deltaX = Math.abs(e.clientX - dragStart.value.x)
  const deltaY = Math.abs(e.clientY - dragStart.value.y)
  
  if (deltaX <= 5 && deltaY <= 5) {
    emit('select', props.component)
    e.stopPropagation()
  }
  
  isDragging.value = false
  document.removeEventListener('mousemove', handleMouseMove)
  document.removeEventListener('mouseup', handleMouseUp)
}

// 点击处理
const handleClick = (e) => {
  if (!props.editable) return
  if (!isDragging.value) {
    e.stopPropagation()
    emit('select', props.component)
  }
}

// 开始调整大小
const startResize = (direction, e) => {
  isResizing.value = true
  resizeDirection.value = direction
  resizeStart.value = {
    x: e.clientX,
    y: e.clientY,
    width: props.component.width,
    height: props.component.height,
    left: props.component.x,
    top: props.component.y,
  }
  
  document.addEventListener('mousemove', handleResize)
  document.addEventListener('mouseup', stopResize)
}

// 调整大小处理
const handleResize = (e) => {
  if (!isResizing.value) return
  
  const deltaX = e.clientX - resizeStart.value.x
  const deltaY = e.clientY - resizeStart.value.y
  
  // 考虑页面缩放比例，转换回A4页面坐标系
  const scaledDeltaX = deltaX / props.pageScale
  const scaledDeltaY = deltaY / props.pageScale
  
  let newWidth = resizeStart.value.width
  let newHeight = resizeStart.value.height
  let newX = resizeStart.value.left
  let newY = resizeStart.value.top
  
  switch (resizeDirection.value) {
    case 'top-left':
      newWidth = resizeStart.value.width - scaledDeltaX
      newHeight = resizeStart.value.height - scaledDeltaY
      newX = resizeStart.value.left + scaledDeltaX
      newY = resizeStart.value.top + scaledDeltaY
      break
    case 'top-right':
      newWidth = resizeStart.value.width + scaledDeltaX
      newHeight = resizeStart.value.height - scaledDeltaY
      newY = resizeStart.value.top + scaledDeltaY
      break
    case 'bottom-left':
      newWidth = resizeStart.value.width - scaledDeltaX
      newHeight = resizeStart.value.height + scaledDeltaY
      newX = resizeStart.value.left + scaledDeltaX
      break
    case 'bottom-right':
      newWidth = resizeStart.value.width + scaledDeltaX
      newHeight = resizeStart.value.height + scaledDeltaY
      break
  }
  
  newWidth = Math.max(100, newWidth)
  newHeight = Math.max(60, newHeight)
  newX = Math.max(0, Math.min(newX, A4_WIDTH - newWidth))
  newY = Math.max(0, Math.min(newY, A4_HEIGHT - newHeight))
  
  emit('update', props.component.id, {
    width: newWidth,
    height: newHeight,
    x: newX,
    y: newY,
  })
}

// 停止调整大小
const stopResize = () => {
  isResizing.value = false
  document.removeEventListener('mousemove', handleResize)
  document.removeEventListener('mouseup', stopResize)
}

// 删除组件
const deleteComponent = () => {
  // 触发删除组件事件
  emit('delete', props.component.id)
}

// 处理字段插入
const handleFieldInserted = (field) => {
  // 字段插入后的处理
  console.log('字段已插入:', field)
}

// 处理字段删除
const handleFieldDeleted = (field) => {
  // 字段删除后的处理
  console.log('字段已删除:', field)
}

// 处理字段节点点击
const handleFieldNodeClick = (detail) => {
  console.log('FieldTextContainer: 收到字段节点点击:', detail?.attrs?.fieldName)
  emit('field-node-click', detail)
}

// 暴露方法
const getEditorContent = () => {
  return editorRef.value?.getContent() || content.value
}

const getEditorText = () => {
  return editorRef.value?.getText() || ''
}

const getEditorHTML = () => {
  return editorRef.value?.getHTML() || ''
}

defineExpose({
  getEditorContent,
  getEditorText,
  getEditorHTML,
})
</script>

<style scoped>
.field-text-container {
  position: absolute;
  background: transparent;
  border: 2px solid transparent;
  border-radius: 4px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.00);
  display: flex;
  flex-direction: column;
  transition: border-color 0.3s, box-shadow 0.3s;
  font-size: inherit;
}

.field-text-container.is-editable:hover {
  border-color: #409eff;
  box-shadow: 0 2px 12px rgba(64, 158, 255, 0.2);
}

.field-text-container.is-selected {
  border-color: #409eff;
  box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.3);
  z-index: 10;
}

.editor-wrapper {
  flex: 1;
  width: 100%;
  height: 100%;
  padding: 8px;
  box-sizing: border-box;
  font-size: inherit;
}

.resize-handles {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
}

.resize-handle {
  position: absolute;
  width: 10px;
  height: 10px;
  background: #409eff;
  border: 2px solid white;
  border-radius: 50%;
  pointer-events: auto;
}

.resize-handle.top-left {
  top: -5px;
  left: -5px;
  cursor: nw-resize;
}

.resize-handle.top-right {
  top: -5px;
  right: -5px;
  cursor: ne-resize;
}

.resize-handle.bottom-left {
  bottom: -5px;
  left: -5px;
  cursor: sw-resize;
}

.resize-handle.bottom-right {
  bottom: -5px;
  right: -5px;
  cursor: se-resize;
}

.component-actions {
  position: absolute;
  top: -24px;
  right: 0;
  display: flex;
  gap: 8px;
}

.delete-button {
  background: #f56c6c;
  color: white;
  padding: 2px 6px;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  font-size: 12px;
  transition: all 0.3s;
}

.delete-button:hover {
  background: #f5222d;
}

.delete-button :deep(el-icon) {
  font-size: 10px;
}
</style>
