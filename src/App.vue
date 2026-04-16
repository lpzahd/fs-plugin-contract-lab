<script setup>
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import TemplateManager from './components/TemplateManager.vue'
import ContractGenerator from './components/ContractGenerator.vue'
import { bitable } from '@lark-base-open/js-sdk'
import { ElMessageBox, ElMessage } from 'element-plus'
import { TableNames, getRequiredTableNames, getTableConfig } from './config/tableConfig'

const { t } = useI18n()

const activeTab = ref('manager')
const tableMetaList = ref([])
const missingTables = ref([])
const templateManagerRef = ref(null)
const templates = ref([])

// 从TemplateManager获取模板数据
const getTemplates = (tab) => {
  // 只有当切换到合同生成标签时才重新加载模板数据
  if (tab?.props?.name === 'generator' && templateManagerRef.value) {
    // 创建一个新的数组，确保引用发生变化，从而触发 watch
    templates.value = [...templateManagerRef.value.getTemplates()]
  }
}

const checkTables = async () => {
  try {
    const tableList = await bitable.base.getTableMetaList()
    tableMetaList.value = tableList
    
    // 检查是否存在所需的表
    const requiredTables = getRequiredTableNames()
    missingTables.value = requiredTables.filter(tableName => {
      return !tableList.some(table => table.name === tableName)
    })
    
    // 如果有缺失的表，弹窗提示
    if (missingTables.value.length > 0) {
      const action = await ElMessageBox.confirm(
        `缺少以下表格：${missingTables.value.join('、')}，是否自动创建？`,
        '提示',
        {
          confirmButtonText: t('confirm'),
          cancelButtonText: t('cancel'),
          type: 'warning'
        }
      )
      
      if (action === 'confirm') {
        await createMissingTables()
      }
    }
  } catch (error) {
    console.error('读取表格失败:', error)
  }
}

const createMissingTables = async () => {
  try {
     console.info('missingTables:', missingTables)
    for (const tableName of missingTables.value) {
      console.info('tableName:', tableName)
      const tableConfig = getTableConfig(tableName)
      if (tableConfig) {
        // 创建表格
        await bitable.base.addTable({
          name: tableConfig.name,
          fields: tableConfig.fields
        });
      }
    }
    ElMessage.success('表格创建成功')
  } catch (error) {
    console.error('创建表格失败:', error)
    ElMessage.error('表格创建失败')
  }
}

onMounted(() => {
  checkTables()
})
</script>

<template>
  <div class="app-container">
    <div class="app-header">
      <div class="header-content">
        <h2>{{ t('appTitle') }}</h2>
        <div class="company-badge">{{ t('companyName') }}</div>
      </div>
    </div>
    
    <el-tabs v-model="activeTab" class="main-tabs" @tab-click="getTemplates">
      <el-tab-pane :label="t('templateManager')" name="manager">
        <TemplateManager ref="templateManagerRef" />
      </el-tab-pane>
      <el-tab-pane :label="t('contractGenerator')" name="generator">
        <ContractGenerator :templates="templates" />
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<style scoped>
.app-container {
  width: 100%;
  min-width: 410px;
  height: 100vh;
  display: flex;
  flex-direction: column;
  padding: 16px;
  box-sizing: border-box;
}

.app-header {
  display: flex;
  justify-content: center;
  align-items: center;
  margin-bottom: 16px;
}

.header-content {
  text-align: center;
}

.header-content h2 {
  margin: 0 0 4px 0;
  font-size: 20px;
  color: #303133;
  font-weight: bold;
}

.company-badge {
  font-size: 12px;
  color: #909399;
  font-weight: normal;
  padding-top: 4px;
}

.main-tabs {
  flex: 1;
  overflow: hidden;
}

:deep(.el-tabs__content) {
  height: calc(100% - 60px);
  overflow-y: auto;
}

:deep(.el-tab-pane) {
  height: 100%;
}
</style>
