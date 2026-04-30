<template>
  <div 
    class="template-canvas" 
    ref="canvasRef"
    @click="handleCanvasClick"
    @dragover.prevent
    @drop="handleDrop"
  >
    <div 
      class="a4-page" 
      :style="pageStyle"
    >
      <template v-for="component in components" :key="component.id">
        <DraggableComponent
          v-if="component.type !== 'fieldTextContainer' && component.type !== 'tableContainer'"
          :component="component"
          :is-selected="selectedComponent?.id === component.id"
          :get-field-name="getFieldName"
          :editable="editable"
          :page-scale="pageScale"
          @select="selectComponent"
          @update="updateComponent"
          @delete="deleteComponent"
        />
        <FieldTextContainer
          v-else-if="component.type === 'fieldTextContainer'"
          :component="component"
          :is-selected="selectedComponent?.id === component.id"
          :editable="editable"
          :page-scale="pageScale"
          @select="selectComponent"
          @update="updateComponent"
          @delete="deleteComponent"
          @field-node-click="handleFieldNodeClick"
        />
        <TableContainer
          v-else-if="component.type === 'tableContainer'"
          :component="component"
          :is-selected="selectedComponent?.id === component.id"
          :editable="editable"
          :page-scale="pageScale"
          @select="selectComponent"
          @update="updateComponent"
          @delete="deleteComponent"
          @field-node-click="handleFieldNodeClick"
        />
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import DraggableComponent from './DraggableComponent.vue'
import FieldTextContainer from './FieldTextContainer.vue'
import TableContainer from './TableContainer.vue'

const props = defineProps({
  components: {
    type: Array,
    default: () => []
  },
  scale: {
    type: Number,
    default: 1
  },
  getFieldName: {
    type: Function,
    default: () => ''
  },
  editable: {
    type: Boolean,
    default: true
  }
})

const emit = defineEmits([
  'update:components',
  'select',
  'deselect',
  'drop',
  'field-node-click'
])

const canvasRef = ref(null)
const selectedComponent = ref(null)
const draggingData = ref(null)
const containerWidth = ref(800)
const resizeObserver = ref(null)

const A4_WIDTH = 794
const A4_HEIGHT = 1123
const A4_RATIO = A4_WIDTH / A4_HEIGHT
const MIN_SHORT_SIDE = 300

const updateContainerWidth = () => {
  if (canvasRef.value) {
    const clientWidth = canvasRef.value.clientWidth
    containerWidth.value = Math.max(40, clientWidth) - 40
  }
  // 确保 containerWidth 不为零
  containerWidth.value = Math.max(40, containerWidth.value)
}

const pageScale = computed(() => {
  return containerWidth.value / A4_WIDTH
})

const pageStyle = computed(() => {
  // 根据A4比例计算画布高度
  const canvasHeight = containerWidth.value / A4_RATIO
  
  // 打印画布尺寸和缩放比例
  // console.log('TemplateCanvas - 画布尺寸:', { width: containerWidth.value, height: canvasHeight });
  // console.log('TemplateCanvas - 缩放比例:', props.scale);
  // console.log('TemplateCanvas - 页面缩放比例:', pageScale.value);
  
  return {
    width: `${containerWidth.value}px`,
    height: `${canvasHeight}px`,
    transform: `scale(${props.scale})`,
    transformOrigin: 'top left'
  }
})

onMounted(() => {
  // 使用 nextTick 确保 DOM 已更新
  nextTick(() => {
    updateContainerWidth()
    
    // 创建 ResizeObserver 来持续监测容器尺寸变化
    if (canvasRef.value) {
      resizeObserver.value = new ResizeObserver(() => {
        updateContainerWidth()
      })
      resizeObserver.value.observe(canvasRef.value)
    }
  })
  
  window.addEventListener('resize', updateContainerWidth)
})

onUnmounted(() => {
  window.removeEventListener('resize', updateContainerWidth)
  // 清理 ResizeObserver
  if (resizeObserver.value) {
    resizeObserver.value.disconnect()
    resizeObserver.value = null
  }
})

const handleCanvasClick = () => {
  if (props.editable) {
    selectedComponent.value = null
    emit('deselect')
  }
}

const selectComponent = (component) => {
  if (props.editable) {
    selectedComponent.value = component
    emit('select', component)
  }
}

const updateComponent = (id, updates) => {
  const index = props.components.findIndex(c => c.id === id)
  if (index > -1) {
    const newComponents = [...props.components]
    newComponents[index] = { ...newComponents[index], ...updates }
    emit('update:components', newComponents)
    if (selectedComponent.value?.id === id) {
      selectedComponent.value = { ...selectedComponent.value, ...updates }
    }
  }
}

const deleteComponent = (id) => {
  const newComponents = props.components.filter(c => c.id !== id)
  emit('update:components', newComponents)
  if (selectedComponent.value?.id === id) {
    selectedComponent.value = null
    emit('deselect')
  }
}

const handleFieldNodeClick = (detail) => {
  // console.log('TemplateCanvas handleFieldNodeClick called, detail:', detail)
  // console.log('TemplateCanvas detail.attrs:', detail?.attrs)
  // console.log('TemplateCanvas detail.node:', detail?.node)
  emit('field-node-click', detail)
}

const handleDrop = (event) => {
  event.preventDefault()
  event.stopPropagation()
  
  if (!draggingData.value) return
  
  // 确保容器宽度已经更新
  updateContainerWidth()
  
  // 获取 A4 页面的实际位置
  const a4PageElement = canvasRef.value.querySelector('.a4-page')
  if (!a4PageElement) return
  
  const a4PageRect = a4PageElement.getBoundingClientRect()
  
  // 计算鼠标相对于 A4 页面的位置
  const relativeX = event.clientX - a4PageRect.left
  const relativeY = event.clientY - a4PageRect.top
  
  // 计算实际的缩放比例（考虑用户设置的缩放和页面缩放）
  const actualScale = props.scale * pageScale.value
  
  // 确保缩放比例不为零
  const safeScale = Math.max(0.001, actualScale)
  
  // 计算相对于 A4 页面的位置
  const x = relativeX / safeScale
  const y = relativeY / safeScale
  
  emit('drop', {
    type: draggingData.value.type,
    data: draggingData.value,
    x,
    y
  })
  
  draggingData.value = null
}

// 设置拖拽数据（供父组件调用）
const setDraggingData = (data) => {
  draggingData.value = data
}

// 添加组件
const addComponent = (componentData) => {
  const newComponents = [...props.components, componentData]
  emit('update:components', newComponents)
  // 延迟设置选中组件，确保DOM已经更新
  setTimeout(() => {
    selectedComponent.value = componentData
    emit('select', componentData)
  }, 0)
}

// 清空画布
const clearCanvas = () => {
  emit('update:components', [])
  selectedComponent.value = null
  emit('deselect')
}

// 监听 selectedComponent 的属性变化，同步到 components 数组
watch(() => selectedComponent.value, (newVal) => {
  if (newVal && props.editable) {
    // 监听字体大小变化
    watch(() => newVal.fontSize, (newSize) => {
      updateComponent(newVal.id, { fontSize: newSize })
    })
    
    // 监听字体粗细变化
    watch(() => newVal.fontWeight, (newWeight) => {
      updateComponent(newVal.id, { fontWeight: newWeight })
    })
    
    // 监听对齐方式变化
    watch(() => newVal.textAlign, (newAlign) => {
      updateComponent(newVal.id, { textAlign: newAlign })
    })
    
    // 监听宽度变化
    watch(() => newVal.width, (newWidth) => {
      updateComponent(newVal.id, { width: newWidth })
    })
    
    // 监听高度变化
    watch(() => newVal.height, (newHeight) => {
      updateComponent(newVal.id, { height: newHeight })
    })
  }
}, { immediate: true })

defineExpose({
  setDraggingData,
  addComponent,
  clearCanvas,
  selectedComponent,
  updateContainerWidth
})
</script>

<style scoped>
.template-canvas {
  flex: 1;
  overflow: auto;
  background: white;
  padding: 10px;
  display: flex;
  align-items: flex-start;
  min-height: 500px;
  position: relative;
  width: 100%;
  max-width: none;
  margin: 0;
}

.a4-page {
  background: white;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.15);
  position: relative;
  overflow: hidden;
  transition: transform 0.3s ease;
}
</style>
