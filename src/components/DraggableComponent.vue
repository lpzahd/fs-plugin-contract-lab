<template>
  <div
    class="draggable-component"
    :class="{ 'is-selected': isSelected && props.editable, 'is-editable': props.editable }"
    :style="componentStyle"
    @mousedown.stop="handleMouseDown"
    @click.stop="handleClick"
  >
    <div class="component-content">
      <div v-if="component.type === 'text' || component.type === 'fieldText'" class="text-content">
        <el-input 
          v-if="component.type === 'text' && props.editable"
          v-model="localContent" 
          type="textarea" 
          placeholder="请输入文本" 
          :rows="5" 
          resize="none"
          :style="textStyle"
          :disabled="!props.editable"
          @mousedown.stop="handleMouseDown"
        />
        <div v-else :class="component.type === 'text' ? 'text-display' : 'field-text-content'" :style="textStyle">
          {{ localContent }}
        </div>
      </div>
      <div v-else-if="component.type === 'image'" class="image-content">
        <template v-if="editable">
          <div class="image-uploader" v-loading="uploadLoading" element-loading-text="上传中...">
            <el-upload
              class="upload-content"
              :show-file-list="false"
              :auto-upload="false"
              :on-change="handleImageUpload"
              @mousedown.stop="handleMouseDown"
            >
              <el-image v-if="imageUrl" :src="imageUrl" class="image" fit="scale-down" @mousedown.stop="handleMouseDown" />
              <el-icon v-else class="image-uploader-icon" @mousedown.stop="handleMouseDown"><Plus /></el-icon>
            </el-upload>
          </div>
        </template>
        <template v-else>
          <el-image v-if="imageUrl" :src="imageUrl" class="image" fit="scale-down" />
          <div v-else class="image-placeholder">图片</div>
        </template>
      </div>
      <div v-else-if="component.type === 'fieldImage'" class="image-content">
        <template v-if="editable">
          <div class="field-image-placeholder">
            <el-icon class="placeholder-icon"><Picture /></el-icon>
            <div class="placeholder-text">图片字段</div>
          </div>
        </template>
        <template v-else>
          <el-image v-if="imageUrl" :src="imageUrl" class="image" fit="scale-down" />
          <div v-else class="field-image-placeholder">
            <el-icon class="placeholder-icon"><Picture /></el-icon>
            <div class="placeholder-text">图片字段</div>
          </div>
        </template>
      </div>
      <div v-else-if="component.type === 'divider'" class="divider-content">
        <div class="divider-line" :style="dividerStyle"></div>
      </div>
    </div>
    
    <div v-if="editable && component.boundField" class="field-label">
      <el-icon><Link /></el-icon>
      <span>{{ props.getFieldName(component.boundField) }}</span>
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
import { Plus, Link, DataAnalysis, Delete, Loading, Picture } from '@element-plus/icons-vue'
import { bitable } from '@lark-base-open/js-sdk'
import { ElMessage } from 'element-plus'
import { TableNames } from '../config/tableConfig'

const props = defineProps({
  component: {
    type: Object,
    required: true
  },
  isSelected: {
    type: Boolean,
    default: false
  },
  getFieldName: {
    type: Function,
    required: true
  },
  editable: {
    type: Boolean,
    default: true
  },
  pageScale: {
    type: Number,
    default: 1
  }
})

const emit = defineEmits(['select', 'update', 'delete'])

const localContent = ref(props.component.content)
const isDragging = ref(false)
const isResizing = ref(false)
const dragStart = ref({ x: 0, y: 0 })
const resizeStart = ref({ x: 0, y: 0, width: 0, height: 0, left: 0, top: 0 })
const resizeDirection = ref('')
const uploadLoading = ref(false)
const imageUrl = ref(props.component.type === 'image' || props.component.type === 'fieldImage' ? props.component.src : props.component.content)
const localRecordId = ref(props.component.recordId)

// 监听props.component.recordId的变化
watch(() => props.component.recordId, (newRecordId) => {
  localRecordId.value = newRecordId
})

// 监听props.component的变化，确保textStyle能够正确更新
watch(() => props.component, () => {
  // 当props.component变化时，textStyle会自动重新计算
}, { deep: true })

// 监听props.component.content的变化
watch(() => props.component.content, (newContent) => {
  if (newContent !== localContent.value) {
    localContent.value = newContent
  }
})

// 监听props.component.src的变化
watch(() => props.component.src, (newSrc) => {
  if (props.component.type === 'image' || props.component.type === 'fieldImage') {
    imageUrl.value = newSrc
  }
})

// 检查URL是否有效
const checkImageUrl = async (url) => {
  if (!url) return false
  try {
    const response = await fetch(url, { method: 'HEAD' })
    console.log('检查图片URL:', url, response)
    return response.ok
  } catch (error) {
    console.warn('检查图片URL失败:', error)
    return false
  }
}

// 从recordId获取永久图片URL
const fetchImageUrl = async () => {
  if (localRecordId.value && props.component.type === 'image') {
    // console.log('获取图片URL:', localRecordId.value)
    // 先检查现有src是否有效
    if (props.component.src) {
      const isValid = await checkImageUrl(props.component.src)
      if (isValid) {
        imageUrl.value = props.component.src
        return
      }
    }
    
    // URL无效时重新获取
    try {
      // 获取图片附件表
      const tableList = await bitable.base.getTableMetaList()
      const imageTableMeta = tableList.find(table => table.name === TableNames.IMAGE_ATTACHMENT)
      
      if (imageTableMeta) {
        const table = await bitable.base.getTableById(imageTableMeta.id)
        if (table) {
          // 获取图片字段
          const imageField = await table.getField('图片')
          if (imageField) {
            // 获取附件URL
            const imageUrls = await safeGetAttachmentUrls(imageField, localRecordId.value)
            if (imageUrls?.length > 0 && imageUrls[0]) {
              imageUrl.value = imageUrls[0]
              // 更新本地content
              localContent.value = imageUrls[0]
            }
          }
        }
      }
    } catch (error) {
      console.error('获取图片URL失败:', error)
    }
  }
}

// 组件加载时获取图片URL
fetchImageUrl()

const A4_WIDTH = 794
const A4_HEIGHT = 1123
const MAX_IMAGE_SIZE = 100 * 1024 * 1024 // 100MB

// 边框宽度固定为 8px（左右/上下各4px）
const BORDER_WIDTH = 8

const componentStyle = computed(() => ({
  left: `${props.component.x * props.pageScale}px`,
  top: `${props.component.y * props.pageScale}px`,
  width: `${(props.component.width + BORDER_WIDTH) * props.pageScale}px`,
  height: `${(props.component.height + BORDER_WIDTH) * props.pageScale}px`
}))

const textStyle = computed(() => ({
  fontSize: `${(props.component.fontSize || 14) * props.pageScale}px`,
  fontWeight: props.component.fontWeight || 'normal',
  textAlign: props.component.textAlign || 'left',
  width: '100%',
  height: '100%',
  lineHeight: '1.5',
  whiteSpace: 'pre-wrap',
  wordWrap: 'break-word'
}))

const dividerStyle = computed(() => {
  const height = (props.component.height || 1) * props.pageScale
  const color = props.component.color || '#000000'
  const dashedWidth = props.component.dashedWidth || 12
  if (props.component.dashed) {
    return {
      width: '100%',
      height: `${height}px`,
      background: `repeating-linear-gradient(to right, ${color}, ${color} ${dashedWidth}px, transparent ${dashedWidth}px, transparent ${dashedWidth * 2}px)`
    }
  } else {
    return {
      width: '100%',
      height: `${height}px`,
      backgroundColor: color
    }
  }
})

watch(localContent, (newVal) => {
  if (props.component.type === 'image') {
    emit('update', props.component.id, { src: newVal, recordId: localRecordId.value })
  } else {
    emit('update', props.component.id, { content: newVal, recordId: localRecordId.value })
  }
})

const handleMouseDown = (e) => {
  if (!props.editable) return
  // 记录初始鼠标位置
  dragStart.value = {
    x: e.clientX,
    y: e.clientY,
    componentX: props.component.x,
    componentY: props.component.y
  }
  isDragging.value = false
  
  document.addEventListener('mousemove', handleMouseMove)
  document.addEventListener('mouseup', handleMouseUp)
}

const handleMouseMove = (e) => {
  // 计算鼠标移动距离
  const deltaX = Math.abs(e.clientX - dragStart.value.x)
  const deltaY = Math.abs(e.clientY - dragStart.value.y)
  
  // 如果移动距离超过5px，认为是拖拽操作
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
    
    emit('update', props.component.id, { x: newX, y: newY, recordId: localRecordId.value })
  }
}

const handleMouseUp = (e) => {
  // 计算鼠标移动距离
  const deltaX = Math.abs(e.clientX - dragStart.value.x)
  const deltaY = Math.abs(e.clientY - dragStart.value.y)
  
  // 如果移动距离小于5px，认为是点击操作，触发选择
  if (deltaX <= 5 && deltaY <= 5) {
    emit('select', props.component)
    // 阻止事件冒泡，避免触发 canvas 的 click 事件导致取消选中
    e.stopPropagation()
  }
  
  isDragging.value = false
  isResizing.value = false
  document.removeEventListener('mousemove', handleMouseMove)
  document.removeEventListener('mouseup', handleMouseUp)
}

const startResize = (direction, e) => {
  isResizing.value = true
  resizeDirection.value = direction
  resizeStart.value = {
    x: e.clientX,
    y: e.clientY,
    width: props.component.width,
    height: props.component.height,
    left: props.component.x,
    top: props.component.y
  }
  
  document.addEventListener('mousemove', handleResize)
  document.addEventListener('mouseup', stopResize)
}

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
  
  // 根据组件类型设置不同的最小尺寸限制
  const minWidth = props.component.type === 'divider' ? 20 : 50
  const minHeight = props.component.type === 'divider' ? 1 : 30
  newWidth = Math.max(minWidth, newWidth)
  newHeight = Math.max(minHeight, newHeight)
  newX = Math.max(0, Math.min(newX, A4_WIDTH - newWidth))
  newY = Math.max(0, Math.min(newY, A4_HEIGHT - newHeight))
  
  emit('update', props.component.id, {
    width: newWidth,
    height: newHeight,
    x: newX,
    y: newY,
    recordId: localRecordId.value
  })
}

const stopResize = () => {
  isResizing.value = false
  document.removeEventListener('mousemove', handleResize)
  document.removeEventListener('mouseup', stopResize)
}

const deleteComponent = async () => {
  // 检查是否有recordId记录，如果有则删除多维表格中的记录（仅对普通图片组件）
  if (localRecordId.value && props.component.type === 'image') {
    try {
      // 获取图片附件表
      const tableList = await bitable.base.getTableMetaList()
      const imageTableMeta = tableList.find(table => table.name === TableNames.IMAGE_ATTACHMENT)
      
      if (imageTableMeta) {
        const table = await bitable.base.getTableById(imageTableMeta.id)
        if (table) {
          // 删除记录
          await table.deleteRecords([localRecordId.value])
          console.log('删除图片记录成功:', localRecordId.value)
        }
      }
    } catch (error) {
      console.error('删除图片记录失败:', error)
    }
  }
  
  // 触发删除组件事件
  emit('delete', props.component.id)
}

// 安全的获取附件链接
const safeGetAttachmentUrls = async (field, recordId) => {
  try {
    return await field?.getAttachmentUrls(recordId) || []
  } catch (error) {
    console.warn('获取附件链接失败:', error);
    return []
  }
}



const handleImageUpload = async (file) => {
  const rawFile = file.raw
  
  // 验证文件类型
  const isImage = rawFile.type.startsWith('image/')
  if (!isImage) {
    ElMessage.error('只能上传图片文件!')
    return
  }
  
  // 验证文件大小
  if (rawFile.size > MAX_IMAGE_SIZE) {
    ElMessage.error('图片大小不能超过100MB!')
    return
  }
  
  uploadLoading.value = true
  
  try {
    // 获取图片附件表
    const tableList = await bitable.base.getTableMetaList()
    const imageTableMeta = tableList.find(table => table.name === TableNames.IMAGE_ATTACHMENT)
    
    if (!imageTableMeta) {
      ElMessage.error('未能找到图片附件表');
      return;
    }
    
    const table = await bitable.base.getTableById(imageTableMeta.id)
    if (!table) {
      ElMessage.error('未能加载图片附件表');
      return;
    }
    
    // 如果有recordId记录，则删除已有记录
    if (localRecordId.value) {
      try {
        await table.deleteRecords([localRecordId.value])
        console.log('删除旧图片记录成功:', localRecordId.value)
      } catch (error) {
        console.error('删除旧图片记录失败:', error)
      }
    }
    
    // 生成图片ID
    const imageId = `image_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    
    // 创建图片ID单元格
    const imageIdField = await table.getField('图片ID')
    const imageIdCell = await imageIdField.createCell(imageId)
    
    // 创建图片附件单元格
    const imageField = await table.getField('图片')
    const imageCell = await imageField.createCell(rawFile)

    // 保存记录
    const recordId = await table.addRecord([
      imageIdCell,
      imageCell
    ])
    
    // 获取上传后的图片URL用于预览
    const imageUrls = await safeGetAttachmentUrls(imageField, recordId)
    if (imageUrls?.length > 0) {
      const uploadedImageUrl = imageUrls[0]
      if (uploadedImageUrl) {
        // 更新本地imageUrl变量
        imageUrl.value = uploadedImageUrl
        // 更新本地content
        localContent.value = uploadedImageUrl
        // 更新本地recordId
        localRecordId.value = recordId
        emit('update', props.component.id, { src: uploadedImageUrl, recordId: recordId })
        ElMessage.success('图片上传成功')
      } else {
        ElMessage.error('获取图片预览失败')
      }
    } else {
      ElMessage.error('获取图片链接失败')
    }
  } catch (error) {
    console.error('上传失败:', error)
    ElMessage.error('上传失败，请重试')
  } finally {
    uploadLoading.value = false
  }
}

// 文本输入框的鼠标按下事件处理
const handleTextMouseDown = (e) => {
  if (editable) {
    e.preventDefault()
    handleMouseDown(e)
  }
}

// 添加点击事件处理，确保组件可以被点击选中
const handleClick = (e) => {
  if (!props.editable) return
  // 只有当不是拖拽操作时才触发选择
  if (!isDragging.value) {
    e.stopPropagation()
    emit('select', props.component)
  }
}
</script>

<style scoped>
.draggable-component {
  position: absolute;
  border: 2px solid transparent;
  cursor: move;
  box-sizing: border-box;
}

.draggable-component.is-editable:hover {
  border-color: #409eff;
}

.draggable-component.is-selected {
  border-color: #409eff;
  z-index: 10;
}

/* 非编辑模式下隐藏边框和鼠标指针 */
.draggable-component:not(.is-editable) {
  cursor: default;
}

.component-content {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
}

.text-content {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  overflow: hidden;
}

.text-display {
  width: 100%;
  height: 100%;
  padding: 16px;
  box-sizing: border-box;
  overflow: hidden;
}

.field-text-content {
  width: 100%;
  height: 100%;
  padding: 16px;
  box-sizing: border-box;
  overflow: hidden;
}

.image-content {
  width: 100%;
  height: 100%;
  padding: 8px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.image-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #f0f0f0;
  color: #909399;
  font-size: 14px;
}

.text-content :deep(.el-text) {
  width: 100%;
  height: 100%;
  padding: 8px;
  margin: 0;
  line-height: 1.5;
  white-space: normal;
  word-wrap: break-word;
  display: block;
  box-sizing: border-box;
}

.text-content :deep(.el-textarea__inner) {
  resize: none;
  border: none !important;
  outline: none !important;
  padding: 8px;
  margin: 0;
  width: 100%;
  height: 100%;
  line-height: 1.5;
  white-space: normal;
  word-wrap: break-word;
  text-align: inherit !important;
  font-weight: inherit !important;
  box-sizing: border-box;
}

.text-content :deep(.el-textarea__inner:disabled) {
  background-color: transparent !important;
  color: inherit !important;
  cursor: default !important;
  border: none !important;
  outline: none !important;
  box-shadow: none !important;
}

.text-content :deep(.el-textarea) {
  width: 100%;
  height: 100%;
  padding: 8px;
  margin: 0;
  border: none !important;
  resize: none !important;;
  box-sizing: border-box;
  box-shadow: none !important;
}

.text-content :deep(.el-textarea.is-disabled) {
  border: none !important;
  background-color: transparent !important;
  box-shadow: none !important;
}

.field-label {
  position: absolute;
  top: -10px;
  left: 0;
  background: #67c23a;
  color: white;
  padding: 2px 8px;
  font-size: 12px;
  border-radius: 4px;
  white-space: nowrap;
  display: flex;
  align-items: center;
  gap: 4px;
}

.field-label :deep(el-icon) {
  font-size: 10px;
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

.image-uploader {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
}

.upload-content {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.3s;
  box-sizing: border-box;
}

.upload-content :deep(.el-upload) {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.upload-content :deep(.el-upload-dragger) {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  box-sizing: border-box;
}

.upload-content:hover {
  background-color: rgba(0, 0, 0, 0.05);
}

.image {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.image-uploader-icon {
  font-size: 28px;
  color: #8c939d;
}

.field-text-display {
  width: 100%;
  height: 100%;
  padding: 8px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  overflow: hidden;
  text-overflow: ellipsis;
}

.field-image-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background-color: #f0f0f0;
  border: 2px dashed #dcdfe6;
  border-radius: 4px;
}

.placeholder-icon {
  font-size: 48px;
  color: #909399;
  margin-bottom: 8px;
}

.placeholder-text {
  font-size: 14px;
  color: #909399;
}

.divider-content {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.divider-line {
  border-radius: 1px;
  width: 100%;
}
</style>
