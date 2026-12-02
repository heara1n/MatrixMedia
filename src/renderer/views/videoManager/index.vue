<template>
  <div
    class="page-shell video-manager-page"
    @dragover.prevent
    @drop.prevent="onDropVideoFile"
  >
    <div class="page-header">
      <h1 class="page-title">视频管理</h1>
      <p class="page-desc">
        选择视频或目录发布，也可以直接把视频文件拖到这里。
      </p>
    </div>

    <div class="toolbar neu-panel" role="group" aria-label="发布操作">
      <el-button
        class="neu-button neu-button--primary"
        icon="el-icon-upload2"
        @click="selectVideoFile"
      >
        选择视频发布
      </el-button>
      <el-button class="neu-button neu-button--teal" icon="el-icon-folder-opened" @click="openDirectoryPublish">
        目录发布
      </el-button>
      <el-button class="neu-button neu-button--amber" icon="el-icon-edit-outline" @click="openArticlePublish">
        发布文章
      </el-button>
    </div>

    <LocalVideoPublish ref="localPublishRef" @published="loadRecords" />
    <LocalArticlePublish ref="articlePublishRef" @published="loadRecords" />

    <section class="history" aria-labelledby="video-history-heading">
      <div class="history-header">
        <h2 id="video-history-heading">本地发布记录</h2>
        <el-button
          class="neu-button"
          icon="el-icon-download"
          :loading="exportingHistory"
          @click="exportHistory"
        >
          导出当前记录
        </el-button>
      </div>
      <p v-if="!Object.keys(dataList).length" class="history-empty">暂无发布记录</p>
      <template v-for="(item, index) in dataList">
        <el-card
          v-if="item && item.length"
          :key="index"
          class="record-card neu-panel"
          shadow="never"
        >
          <h3 slot="header" class="date-label">{{ index }}</h3>
          <el-table :data="item" class="records-table" style="width: 100%">
            <el-table-column prop="bt" label="标题" min-width="180" />
            <el-table-column prop="phone" label="发布分组" min-width="120" />
            <el-table-column label="发布进度" min-width="320">
              <template slot-scope="scope">
                <div
                  v-for="(sub, si) in scope.row.showAlltype"
                  :key="si"
                  class="progress-row"
                >
                  <span class="pt-name">{{ sub.pt }}</span>
                  <div class="progress-detail">
                    <span class="progress-count"
                      >重发 {{ normalizeCount(sub.republishCount) }} 次</span
                    >
                    <span class="progress-count success"
                      >成功 {{ normalizeCount(sub.publishSuccessCount) }}</span
                    >
                    <span
                      class="progress-count fail"
                      :class="{ 'fail-clickable': hasFailScreenshot(sub) }"
                      :title="
                        hasFailScreenshot(sub)
                          ? '点击查看发布失败时的页面截图'
                          : ''
                      "
                      @click="hasFailScreenshot(sub) && openFailScreenshot(scope.row, sub)"
                      >失败 {{ normalizeCount(sub.publishFailCount) }}</span
                    >
                    <span
                      v-if="normalizeCount(sub.publishAbnormalCount) > 0"
                      class="progress-count fail"
                      :class="{ 'fail-clickable': hasFailScreenshot(sub) }"
                      :title="
                        hasFailScreenshot(sub)
                          ? '点击查看发布异常时的页面截图'
                          : ''
                      "
                      @click="hasFailScreenshot(sub) && openFailScreenshot(scope.row, sub)"
                      >异常
                      {{ normalizeCount(sub.publishAbnormalCount) }}</span
                    >
                    <el-tag
                      size="mini"
                      :type="publishStatusType(sub.publishStatus)"
                      >{{ publishStatusText(sub.publishStatus) }}</el-tag
                    >
                  </div>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="260">
              <template slot-scope="scope">
                <div class="record-actions">
                  <el-button
                    v-if="canGetStatus(scope.row)"
                    class="neu-button"
                    size="mini"
                    :loading="isStatusLoading(scope.row)"
                    :disabled="isStatusLoading(scope.row)"
                    @click="handleGetStatus(scope.row)"
                  >
                    获取状态
                  </el-button>
                  <el-popconfirm
                    popper-class="neu-theme neu-popper"
                    placement="top"
                    confirm-button-text="删除"
                    confirm-button-type="danger"
                    cancel-button-text="取消"
                    icon="el-icon-info"
                    icon-color="var(--neu-danger)"
                    title="确定删除这条记录吗？"
                    @confirm="handleDelete(scope.row, index, scope.$index)"
                  >
                    <el-button slot="reference" class="neu-button neu-button--danger" size="mini">
                      删除
                    </el-button>
                  </el-popconfirm>
                  <el-button
                    v-if="canRepublish(scope.row)"
                    class="neu-button"
                    size="mini"
                    @click="handleRepublish(scope.row)"
                  >
                    重新发布
                  </el-button>
                </div>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </template>
    </section>

    <!-- 发布失败截图：点记录里的「失败 / 异常」次数打开 -->
    <el-dialog
      title="发布失败截图"
      :visible.sync="screenshotDialogVisible"
      width="72%"
      top="6vh"
      append-to-body
      custom-class="neu-theme neu-dialog"
    >
      <div v-loading="screenshotLoading" class="shot-body">
        <div v-if="screenshotPath" class="shot-path">{{
          failScreenshotName(screenshotPath)
        }}</div>
        <img
          v-if="screenshotDataUrl"
          :src="screenshotDataUrl"
          class="shot-img"
          alt="发布失败截图"
        />
        <el-alert
          v-else-if="screenshotError && !screenshotLoading"
          class="shot-error"
          :title="screenshotError"
          type="warning"
          :closable="false"
          show-icon
        />
        <div
          v-else-if="!screenshotLoading"
          class="shot-empty"
        >
          暂无截图
        </div>
      </div>
      <div slot="footer">
        <el-button class="neu-button" size="mini" @click="openFailScreenshotExternally"
          >用系统看图打开</el-button
        >
        <el-button class="neu-button neu-button--primary" size="mini" @click="screenshotDialogVisible = false"
          >关闭</el-button
        >
      </div>
    </el-dialog>

    <!-- 旧的 <webview> 登录弹窗已迁移到主进程独立 BrowserWindow -->
  </div>
</template>

<script>
import { ipcRenderer } from "electron";
import dataRequest from "@/utils/dataRequest";
import copyToClipboard from "@/utils/copy";
import ptConfig from "@/utils/configUrl";
import openLoginWindow from "@/utils/openLoginWindow";
import LocalVideoPublish from "@/components/LocalVideoPublish.vue";
import LocalArticlePublish from "@/components/LocalArticlePublish.vue";
import { normalizeVideoRecordMetadata } from "../../../shared/videoMetadata.js";
import {
  buildAccountPartitionOf,
  recordAccountKeyOf,
  recordGroupOf,
} from "../../../shared/accountIdentity.js";
import { buildPublishHistoryCsv } from "../../../shared/publishHistoryCsv.js";

export default {
  name: "VideoManager",
  components: {
    LocalVideoPublish,
    LocalArticlePublish,
  },
  data() {
    return {
      // 抖音获取发布状态的class名称
      statusCalss: ".video-card-zQ02ng",
      ptConfig,
      dataList: {},
      exportingHistory: false,
      taskHandlers: new Map(),
      statusLoadingMap: {},
      loginData: {},
      showLoginDialog: false,
      // 发布失败截图弹窗
      screenshotDialogVisible: false,
      screenshotLoading: false,
      screenshotDataUrl: "",
      screenshotError: "",
      screenshotPath: "",
    };
  },
  mounted() {
    this._onPuppeteerDone = (event, data) => {
      const { taskId } = data;
      const handler = this.taskHandlers.get(taskId);
      if (handler) {
        handler(data);
        this.taskHandlers.delete(taskId);
      } else {
        this.syncPublishProgress(data);
      }
    };
    ipcRenderer.on("puppeteerFile-done", this._onPuppeteerDone);
  },
  beforeDestroy() {
    ipcRenderer.removeListener("puppeteerFile-done", this._onPuppeteerDone);
  },
  activated() {
    this.loadRecords();
  },
  methods: {
    async exportHistory() {
      if (this.exportingHistory) return;
      const { csv, recordCount } = buildPublishHistoryCsv(this.dataList);
      if (!recordCount) {
        this.$message.info("当前没有可导出的发布记录");
        return;
      }
      this.exportingHistory = true;
      try {
        const result = await ipcRenderer.invoke("publish:export-history", { csv });
        if (result && result.ok) {
          this.$message.success(`已导出 ${recordCount} 条平台发布记录`);
        } else if (!result || !result.canceled) {
          this.$message.error((result && result.message) || "导出失败");
        }
      } catch (error) {
        this.$message.error("导出失败：" + error.message);
      } finally {
        this.exportingHistory = false;
      }
    },
    copy: copyToClipboard,
    getStatusRowKey(row) {
      if (!row) return "";
      // 账号身份按登录主键 accountKey（回退历史 phone "-" 前缀）
      return [
        row.textOtherName || "",
        recordAccountKeyOf(row),
        row.selectedFile || "",
      ].join("-");
    },
    isStatusLoading(row) {
      const key = this.getStatusRowKey(row);
      return !!this.statusLoadingMap[key];
    },
    async handleGetStatus(row) {
      if (!this.canGetStatus(row) || this.isStatusLoading(row)) return;
      const isJuejinArticle = (item) =>
        item && item.textType === "article" && item.pt === "掘金";
      // 只处理「还没拿到作品链接」或「状态仍是发布中」的记录：
      // 拉取该平台作品列表，按标题匹配命中即发布成功（#71：已有链接但状态
      // 卡在「发布中」的记录允许再次核对，否则手动补救路径不存在）
      const targets = (row.showAlltype || []).filter(
        (item) =>
          item &&
          (!item.videoLink || item.publishStatus === "publishing") &&
          (item.textType !== "article" || isJuejinArticle(item))
      );
      if (!targets.length) {
        this.$message.info("没有需要获取状态的记录");
        return;
      }
      const key = this.getStatusRowKey(row);
      this.$set(this.statusLoadingMap, key, true);
      try {
        const tasks = targets.map((item, idx) => ({
          key: String(idx),
          group: recordGroupOf(item),
          platform: item.pt,
          partition: buildAccountPartitionOf(item, item.pt),
          title: item.title || item.bt || item.textOtherName || "",
        }));
        const res = await ipcRenderer.invoke("stats:match-works", { tasks });
        const matches = (res && res.matches) || {};
        let okCount = 0;
        for (const [idx, m] of Object.entries(matches)) {
          if (!m || !m.found) continue;
          const item = targets[Number(idx)];
          if (!item) continue;
          const payload = JSON.parse(JSON.stringify(item));
          delete payload.showAlltype;
          // 视频号等平台无法构造作品直链时，用作品管理页兜底（与掘金逻辑一致）
          const fallbackUrl =
            this.ptConfig[item.pt] && this.ptConfig[item.pt].listIndex
              ? this.ptConfig[item.pt].listIndex
              : "";
          await dataRequest({
            type: "update",
            fileName: "pushData",
            item: {
              ...payload,
              status: true,
              videoLink: m.url || fallbackUrl,
              // 命中即发布成功：与 syncPublishProgress 成功分支对齐，
              // 否则标签渲染取 publishStatus 永远停在「发布中」（#71）
              publishStatus:
                item.publishMode === "draft" ? "draft" : "success",
              publishSuccessCount:
                this.normalizeCount(item.publishSuccessCount) + 1,
              lastPublishMessage: "已通过作品列表确认发布",
              lastPublishAt: Date.now(),
            },
          });
          okCount++;
        }
        const failCount = targets.length - okCount;
        const errors = (res && res.errors) || [];
        if (okCount > 0 && failCount === 0) {
          this.$message.success(`全部 ${okCount} 条记录已确认发布成功`);
        } else if (okCount > 0) {
          this.$message.warning(
            `${okCount} 条已确认发布成功，${failCount} 条未在作品列表中找到`
          );
        } else if (errors.length) {
          this.$message.error(
            "获取失败：" +
              errors.map((e) => `${e.group}·${e.platform} ${e.error}`).join("；")
          );
        } else {
          this.$message.warning(
            "作品列表中未找到对应视频，可能尚未发布成功或被平台删除"
          );
        }
        // 刷新发布记录
        const r = await dataRequest({ type: "get", fileName: "pushData" });
        this.initDataFiltered(r.data || {});
      } catch (err) {
        this.$message.error(
          "获取状态失败：" + (err && err.message ? err.message : err)
        );
      } finally {
        this.$set(this.statusLoadingMap, key, false);
      }
    },
    canGetStatus(row) {
      if (!row) return false;
      if (row.textType !== "article") return true;
      return (row.showAlltype || [row]).some(
        (item) => item && item.textType === "article" && item.pt === "掘金"
      );
    },
    normalizeCount(v) {
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    },
    // ── 发布失败截图 ────────────────────────────────────────────
    // 主进程在平台 handler 失败、或「发布会话疑似没发出去」时截图，
    // 文件名随 donePayload.failScreenshot 返回。这里只负责落库 + 展示。
    pickFailScreenshot(payload, row) {
      const shot = payload && payload.failScreenshot;
      if (shot) return String(shot);
      return String((row && row.failScreenshot) || "");
    },
    hasFailScreenshot(row) {
      return !!this.getFailScreenshot(row);
    },
    /** 详情里的截图路径可能是「本子记录」或某个平台子记录，取第一个存在的 */
    getFailScreenshot(row) {
      if (!row) return "";
      if (row.failScreenshot) return String(row.failScreenshot);
      const hit = (row.showAlltype || row.details || []).find(
        (item) => item && item.failScreenshot
      );
      return hit ? String(hit.failScreenshot) : "";
    },
    failScreenshotName(filePath) {
      const segments = String(filePath || "").split(/[\\/]/);
      return segments[segments.length - 1] || "";
    },
    async openFailScreenshot(row, sub) {
      const filePath = this.getFailScreenshot(sub || row);
      if (!filePath) return;
      this.screenshotLoading = true;
      this.screenshotDialogVisible = true;
      this.screenshotPath = filePath;
      this.screenshotDataUrl = "";
      this.screenshotError = "";
      try {
        const result = await ipcRenderer.invoke(
          "publish:readFailScreenshot",
          filePath
        );
        if (result && result.ok) {
          this.screenshotDataUrl = result.dataUrl;
        } else {
          this.screenshotError =
            (result && result.message) || "读取失败截图失败";
        }
      } catch (e) {
        this.screenshotError = (e && e.message) || "读取失败截图失败";
      } finally {
        this.screenshotLoading = false;
      }
    },
    async openFailScreenshotExternally() {
      if (!this.screenshotPath) return;
      try {
        const ok = await ipcRenderer.invoke(
          "publish:openFailScreenshot",
          this.screenshotPath
        );
        if (!ok) this.$message.warning("截图文件不存在或已被自动清理");
      } catch (e) {
        this.$message.error("打开截图失败：" + ((e && e.message) || e));
      }
    },
    publishStatusType(status) {
      if (status === "success") return "success";
      if (
        status === "fail" ||
        status === "failed" ||
        status === "expired" ||
        status === "abnormal"
      )
        return "danger";
      if (status === "scheduled" || status === "skipped") return "info";
      if (status === "draft") return "info";
      // 登录失效要人工扫码才能恢复，用 danger 让它在列表里显眼（文案见 publishStatusText）
      if (status === "login_required") return "danger";
      return "warning";
    },
    publishStatusText(status) {
      if (status === "success") return "成功";
      if (status === "fail" || status === "failed") return "失败";
      if (status === "abnormal") return "发布异常";
      if (status === "scheduled") return "等待定时发布";
      if (status === "skipped") return "已跳过";
      if (status === "expired") return "任务过期";
      if (status === "draft") return "已保存草稿";
      if (status === "drafting") return "保存草稿中";
      if (status === "login_required") return "需重新登录";
      return "发布中";
    },
    isPublishFailed(row) {
      if (!row) return false;
      if (
        ["fail", "failed", "expired", "abnormal", "login_required"].includes(
          String(row.publishStatus || "")
        )
      )
        return true;
      if (
        Number(row.publishFailCount) > 0 &&
        Number(row.publishSuccessCount) === 0
      )
        return true;
      if (String(row.lastPublishMessage || "").includes("失败")) return true;
      if (String(row.lastPublishMessage || "").includes("过期")) return true;
      return false;
    },
    canRepublish(row) {
      return row && (row.textType === "local" || row.textType === "article");
    },
    async handleRepublish(row) {
      const details = (row && row.showAlltype) || [];
      if (!details.length) {
        this.$message.warning("当前记录没有可重发的平台");
        return;
      }
      if (row.textType === "article") {
        const sample = details[0] || {};
        // 新分组模型：重发目标按 partition / accountKey 标识（同分组同平台
        // 多账号时 phone 前缀不再唯一）
        const failedTargets = details.filter(this.isPublishFailed).map((v) => ({
          pt: v.pt,
          phone: v.phone,
          partition: v.partition,
          accountKey: recordAccountKeyOf(v),
        }));
        const ok = this.$refs.articlePublishRef.openRepublish({
          sample,
          records: details.map((v) => ({
            id: v.id,
            date: v.date,
            pt: v.pt,
            phone: v.phone,
            partition: v.partition,
            accountKey: recordAccountKeyOf(v),
            publishAttemptCount: Number(v.publishAttemptCount) || 1,
            republishCount: Number(v.republishCount),
          })),
          failedTargets,
        });
        if (!ok) return;
        if (failedTargets.length === 0) {
          this.$message.info(
            "未检测到失败平台，已打开发布弹窗，请手动勾选需要重发的平台。"
          );
        }
        return;
      }
      let filePath = details.map((v) => v && v.filePath).find(Boolean);
      const remoteFileUrl = details
        .map((v) => v && v.remoteFileUrl)
        .find(Boolean);
      const localFileExists =
        filePath && (await ipcRenderer.invoke("fs:existsSync", filePath));
      if (!filePath || (!localFileExists && !remoteFileUrl)) {
        if (!localFileExists && filePath) {
          this.$message.info("本地视频文件已不存在，请重新选择视频文件。");
        } else {
          this.$message.info("历史记录缺少视频路径，请先重新选择视频文件。");
        }
        filePath = await ipcRenderer.invoke("dialog:openVideoFile");
        if (!filePath) {
          this.$message.warning("未选择视频文件，已取消重发。");
          return;
        }
      } else if (!localFileExists && remoteFileUrl) {
        // 本地文件已删除但有远程 URL，先下载到本地再重发
        try {
          await this.$confirm(
            "本地视频文件已清理，是否从远程地址重新下载？",
            "重新发布",
            {
              confirmButtonText: "重新下载",
              cancelButtonText: "手动选择文件",
              distinguishCancelAndClose: true,
              type: "warning",
            }
          );
          const loading = this.$loading({
            lock: true,
            text: "正在下载远程视频…",
            background: "rgba(0, 0, 0, 0.7)",
          });
          try {
            filePath = await ipcRenderer.invoke(
              "publish:downloadRemoteFile",
              remoteFileUrl
            );
            this.$message.success("远程视频下载完成");
          } catch (dlErr) {
            this.$message.error(
              "远程视频下载失败: " + (dlErr.message || dlErr)
            );
            return;
          } finally {
            loading.close();
          }
        } catch (action) {
          if (action === "close") {
            this.$message.info("已取消重发。");
            return;
          }
          // 用户选择手动选择文件
          filePath = await ipcRenderer.invoke("dialog:openVideoFile");
          if (!filePath) {
            this.$message.warning("未选择视频文件，已取消重发。");
            return;
          }
        }
      } else {
        let shouldChooseNewVideo = false;
        try {
          await this.$confirm("是否重新选择视频文件后再重发？", "重新发布", {
            confirmButtonText: "重新选择视频",
            cancelButtonText: "沿用原视频",
            distinguishCancelAndClose: true,
            type: "warning",
          });
          shouldChooseNewVideo = true;
        } catch (action) {
          if (action === "close") {
            this.$message.info("已取消重发。");
            return;
          }
        }
        if (shouldChooseNewVideo) {
          const selectedPath = await ipcRenderer.invoke("dialog:openVideoFile");
          if (!selectedPath) {
            this.$message.warning("未选择视频文件，已取消重发。");
            return;
          }
          filePath = selectedPath;
        }
      }

      const sample = details[0] || {};
      const normalizedDetails = details.map((record) => ({
        record,
        metadata: normalizeVideoRecordMetadata(record),
      }));
      const description =
        normalizedDetails
          .map((item) => item.metadata.description)
          .find(Boolean) || "";
      const shortTitle =
        normalizedDetails
          .filter((item) => item.record.pt === "视频号")
          .map((item) => item.metadata.shortTitle)
          .find(Boolean) || "";
      const failedTargets = details.filter(this.isPublishFailed).map((v) => ({
        pt: v.pt,
        phone: v.phone,
        partition: v.partition,
        accountKey: recordAccountKeyOf(v),
      }));

      const ok = this.$refs.localPublishRef.openRepublish({
        filePath,
        textOtherName: sample.textOtherName || "",
        form: {
          title: sample.bookName || sample.textOtherName || "",
          bt1: sample.bt || "",
          description,
          shortTitle,
          tags: sample.tags || sample.bq || "",
          bq: sample.bq || "",
          creativeStatement: sample.creativeStatement,
          coverPath: sample.coverPath || "",
          noDownload: sample.noDownload === true,
        },
        records: normalizedDetails.map(({ record, metadata }) => ({
          id: record.id,
          date: record.date,
          pt: record.pt,
          phone: record.phone,
          partition: record.partition,
          accountKey: recordAccountKeyOf(record),
          description: metadata.description,
          shortTitle: metadata.shortTitle,
          tags: metadata.tags,
          publishAttemptCount: Number(record.publishAttemptCount) || 1,
          republishCount: Number(record.republishCount),
        })),
        failedTargets,
      });
      if (!ok) return;
      if (failedTargets.length === 0) {
        this.$message.info(
          "未检测到失败平台，已打开发布弹窗，请手动勾选需要重发的平台。"
        );
      }
    },
    getFileName(filePath) {
      if (!filePath) return "";
      const s = String(filePath).replace(/\\/g, "/");
      const arr = s.split("/");
      return arr[arr.length - 1] || "";
    },
    fillPublishStats(row) {
      const copyRow = { ...row };
      const attemptCount = Number(copyRow.publishAttemptCount) || 1;
      copyRow.publishAttemptCount = attemptCount;
      copyRow.republishCount = Number(copyRow.republishCount);
      if (
        !Number.isFinite(copyRow.republishCount) ||
        copyRow.republishCount < 0
      ) {
        copyRow.republishCount = Math.max(0, attemptCount - 1);
      }
      copyRow.publishSuccessCount = this.normalizeCount(
        copyRow.publishSuccessCount
      );
      copyRow.publishFailCount = this.normalizeCount(copyRow.publishFailCount);
      copyRow.publishAbnormalCount = this.normalizeCount(
        copyRow.publishAbnormalCount
      );
      copyRow.publishStatus = copyRow.publishStatus || "publishing";
      // 「发布中」超过 10 分钟未收敛的记录标记为待核对，不能无限挂着（#71）；
      // 只改展示层数据，底层记录仍可被「获取状态」重新确认
      if (
        copyRow.publishStatus === "publishing" &&
        copyRow.lastPublishAt &&
        Date.now() - Number(copyRow.lastPublishAt) > 10 * 60 * 1000
      ) {
        copyRow.publishStatus = "abnormal";
        copyRow.lastPublishMessage =
          copyRow.lastPublishMessage ||
          "发布状态超过 10 分钟未确认，请点「获取状态」人工核对";
      }
      return copyRow;
    },
    recordValue(value) {
      return String(value || "");
    },
    getRecordPhone(row) {
      // 记录身份键：accountKey（回退历史 phone "-" 前缀）
      return recordAccountKeyOf(row);
    },
    getArticleField(row, key) {
      if (!row) return "";
      if (row[key] !== undefined && row[key] !== null)
        return this.recordValue(row[key]);
      const data = row.data || {};
      return this.recordValue(data[key]);
    },
    getArticleTags(row) {
      if (!row) return "";
      const data = row.data || {};
      return this.recordValue(row.bq || row.tags || data.bq || data.tags);
    },
    buildArticleMergeKey(row) {
      return [
        this.recordValue(row && row.textOtherName),
        this.recordValue(row && row.textType),
        this.getRecordPhone(row),
        this.recordValue(row && row.partition),
        this.recordValue(row && row.selectedFile),
        this.getArticleField(row, "content"),
        this.getArticleField(row, "articleFilePath"),
        this.getArticleField(row, "coverPath"),
        this.getArticleField(row, "category"),
        this.getArticleTags(row),
        this.getArticleField(row, "summary"),
      ].join("\u0001");
    },
    isSameArticlePublishRecord(record, target) {
      return (
        this.buildArticleMergeKey(record) === this.buildArticleMergeKey(target)
      );
    },
    findLocalPublishRecord(donePayload) {
      const textType = donePayload.textType || "local";
      const textOtherName =
        donePayload.textOtherName ||
        (donePayload.data && donePayload.data.textOtherName) ||
        "";
      const selectedFile =
        donePayload.selectedFile || this.getFileName(donePayload.filePath);
      const pt = donePayload.pt;
      // 账号身份：partition 优先，回退 accountKey（再回退历史 phone 前缀）
      const payloadPartition = String(donePayload.partition || "");
      const payloadKey = recordAccountKeyOf(donePayload);
      const sameAccount = (sub) => {
        if (
          payloadPartition &&
          String(sub.partition || "") &&
          String(sub.partition) === payloadPartition
        ) {
          return true;
        }
        return recordAccountKeyOf(sub) === payloadKey;
      };
      const dateKeys = Object.keys(this.dataList || {});
      for (const dateKey of dateKeys) {
        const dayRows = this.dataList[dateKey] || [];
        for (const row of dayRows) {
          const details = row.showAlltype || [];
          for (const sub of details) {
            const subPhone = sameAccount(sub);
            if (textType === "article") {
              if (
                sub.textType === "article" &&
                sub.pt === pt &&
                this.isSameArticlePublishRecord(sub, donePayload)
              ) {
                return { date: dateKey, row: sub };
              }
              continue;
            }
            if (
              sub.textType === textType &&
              sub.pt === pt &&
              sub.textOtherName === textOtherName &&
              sub.selectedFile === selectedFile &&
              subPhone
            ) {
              return { date: dateKey, row: sub };
            }
          }
        }
      }
      return null;
    },
    async syncPublishProgress(donePayload) {
      if (!donePayload || !["local", "article"].includes(donePayload.textType))
        return;
      if (donePayload.interrupted) return;
      if (
        !donePayload.pt ||
        String(donePayload.pt).includes("状态") ||
        String(donePayload.pt).includes("登录")
      )
        return;
      const target = this.findLocalPublishRecord(donePayload);
      if (!target || !target.row || !target.row.id) {
        // 静默丢弃会导致记录永久停在「发布中」且无法排查（#71），打日志留痕
        console.warn(
          "[videoManager] 发布回执未匹配到本地记录，请核对标题/文件名/账号是否被改动:",
          JSON.stringify({
            pt: donePayload.pt,
            textType: donePayload.textType,
            textOtherName: donePayload.textOtherName,
            selectedFile:
              donePayload.selectedFile || this.getFileName(donePayload.filePath),
            partition: donePayload.partition,
            accountKey: recordAccountKeyOf(donePayload),
          })
        );
        return;
      }
      const row = this.fillPublishStats(target.row);
      if (donePayload.skipped) {
        await dataRequest({
          type: "update",
          fileName: "pushData",
          item: {
            id: row.id,
            date: target.date,
            publishStatus: "skipped",
            lastPublishMessage:
              donePayload.message || "用户关闭窗口，已跳过发布",
            lastPublishAt: Date.now(),
          },
        });
        this.loadRecords();
        return;
      }
      const success = !!donePayload.status;
      const isDraftMode =
        donePayload.publishMode === "draft" ||
        donePayload.publishToDraft === true;
      // 发布成功后平台会自动跳成功页；5 秒后地址没变说明疑似没发出去，
      // 主进程用 publishAbnormal 标记，这里单独记为「发布异常」而不是成功。
      const abnormal = success && donePayload.publishAbnormal === true;
      // 主进程在失败/异常瞬间截了发布页的图，这里存进记录，之后可以直接回看
      const failScreenshot = this.pickFailScreenshot(donePayload, row);
      if (abnormal) {
        await dataRequest({
          type: "update",
          fileName: "pushData",
          item: {
            id: row.id,
            date: target.date,
            publishAbnormalCount:
              this.normalizeCount(row.publishAbnormalCount) + 1,
            publishStatus: "abnormal",
            ...(failScreenshot ? { failScreenshot } : {}),
            lastPublishMessage:
              donePayload.message ||
              "发布异常：点击发布后 5 秒页面地址未变化，请到平台确认",
            lastPublishAt: Date.now(),
          },
        });
        this.$notify({
          title: "发布异常",
          message:
            donePayload.message ||
            `${donePayload.pt || ""} 发布后页面未跳转，请到平台确认是否已发布`,
          type: "error",
          duration: 0,
        });
        this.loadRecords();
        return;
      }
      await dataRequest({
        type: "update",
        fileName: "pushData",
        item: {
          id: row.id,
          date: target.date,
          publishSuccessCount: success
            ? row.publishSuccessCount + 1
            : row.publishSuccessCount,
          publishFailCount: success
            ? row.publishFailCount
            : row.publishFailCount + 1,
          publishMode: isDraftMode ? "draft" : row.publishMode || "publish",
          publishStatus: success
            ? isDraftMode
              ? "draft"
              : "success"
            : "failed",
          // 成功/存草稿时清掉旧截图，避免把上一次失败的画面留在成功记录上
          failScreenshot: success ? "" : failScreenshot,
          lastPublishMessage:
            donePayload.message ||
            (success
              ? isDraftMode
                ? "保存草稿成功"
                : "发布成功"
              : "发布失败"),
          lastPublishAt: Date.now(),
        },
      });
      if (donePayload.needsAttention) {
        this.$notify({
          title: "发布任务需要处理",
          message: donePayload.message || "任务已转为草稿，请前往平台检查",
          type: "warning",
          duration: 0,
        });
      }
      this.loadRecords();
    },
    selectVideoFile() {
      // 直接弹发布弹窗，弹窗内拖入区/点击选择视频；不再先弹系统文件框
      this.$refs.localPublishRef.open();
    },
    onDropVideoFile(e) {
      // 拖拽视频文件到页面即可进入发布流程（#72），与「选择视频发布」同入口
      const file =
        (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) ||
        null;
      if (!file) return;
      const path = file.path || "";
      const ext = path.split(".").pop().toLowerCase();
      if (!["mp4", "mov", "mkv", "avi", "webm", "m4v"].includes(ext)) {
        this.$message.warning("请拖入视频文件（支持 mp4/mov/mkv/avi/webm/m4v）");
        return;
      }
      this.$refs.localPublishRef.open(path);
    },
    async openDirectoryPublish() {
      this.$refs.localPublishRef.openDirectory();
    },
    openArticlePublish() {
      this.$refs.articlePublishRef.open();
    },

    loadRecords() {
      dataRequest({
        type: "get",
        fileName: "pushData",
      }).then((r) => {
        this.initDataFiltered(r.data || {});
      });
    },

    initDataFiltered(data) {
      const tempObj = {};
      this.dataList = {};
      for (const key in data) {
        const tempData = {};
        const list = data[key] || [];
        list.forEach((row) => {
          if (!["local", "article"].includes(row.textType)) return;
          const mergeKey =
            row.textType === "article"
              ? this.buildArticleMergeKey(row)
              : row.textOtherName +
                "-" +
                row.textType +
                this.getRecordPhone(row) +
                row.selectedFile;
          if (!tempData[mergeKey]) {
            const copyRow = this.fillPublishStats(
              JSON.parse(JSON.stringify(row))
            );
            copyRow.showAlltype = [
              this.fillPublishStats(JSON.parse(JSON.stringify(row))),
            ];
            tempData[mergeKey] = copyRow;
          } else {
            tempData[mergeKey].showAlltype.push(
              this.fillPublishStats(JSON.parse(JSON.stringify(row)))
            );
          }
        });
        if (Object.keys(tempData).length) {
          tempObj[key] = tempData;
        }
      }
      for (const key in tempObj) {
        const v = Object.values(tempObj[key]).reverse();
        this.$set(this.dataList, key, v);
      }
    },

    async opPt(item) {
      try {
        const result = await openLoginWindow(item);
        if (result && result.ok === false) {
          this.$message.error(result.message || "打开登录窗口失败");
        } else if (result && result.reused) {
          this.$message.info("已切换到已打开的登录窗口");
        }
      } catch (e) {
        this.$message.error(
          "打开登录窗口失败：" + (e && e.message ? e.message : e)
        );
      }
    },

    handleDelete(item, dateKey, idx) {
      const promises = item.showAlltype.map((v) =>
        dataRequest({
          type: "delete",
          fileName: "pushData",
          item: {
            id: v.id,
            date: dateKey,
          },
        })
      );
      Promise.all(promises).then(() => {
        this.dataList[dateKey].splice(idx, 1);
        if (this.dataList[dateKey].length === 0) {
          this.$delete(this.dataList, dateKey);
        }
      });
    },
  },
};
</script>

<style lang="scss" scoped>
.video-manager-page {
  max-width: var(--neu-workspace-width);
  margin: 0 auto;
  padding: 36px var(--neu-workspace-gutter) 56px;
}

.page-header {
  margin-bottom: 26px;
}

.page-title {
  color: var(--neu-text);
  font-size: 28px;
  line-height: 1.3;
  letter-spacing: -0.01em;
}

.page-desc {
  color: var(--neu-muted);
}

.toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 22px;
}

.toolbar .el-button + .el-button,
.record-actions .el-button + .el-button {
  margin-left: 0;
}

.history {
  margin-top: 32px;
}

.history-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;

  h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    color: var(--neu-text);
  }
}

.history-empty {
  margin: 0;
  padding: 36px 20px;
  color: var(--neu-muted);
  text-align: center;
  background: var(--neu-base);
  border-radius: var(--neu-radius-panel);
  box-shadow: var(--neu-recessed);
}

.record-card {
  margin-bottom: 32px;

  ::v-deep .el-card__header {
    padding: 20px 22px 12px;
    border-bottom: 0;
    background: transparent;
  }

  ::v-deep .el-card__body {
    padding: 0 14px 14px;
    background: transparent;
  }
}

.date-label {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--neu-text);
}

.records-table {
  color: var(--neu-text);
  background: transparent;
  border-radius: var(--neu-radius-control);

  &::before {
    display: none;
  }

  ::v-deep tr,
  ::v-deep td.el-table__cell {
    background-color: transparent;
  }

  ::v-deep th.el-table__cell {
    color: var(--neu-muted);
    background-color: transparent;
    border-bottom: 1px solid var(--neu-line);
    font-size: 13px;
    font-weight: 500;
  }

  ::v-deep td.el-table__cell {
    padding: 12px 0;
    border-bottom: 1px solid var(--neu-line);
  }

  ::v-deep tbody tr:last-child > td.el-table__cell {
    border-bottom: 0;
  }

  ::v-deep .el-table__row:hover > td.el-table__cell,
  ::v-deep .el-table__row.hover-row > td.el-table__cell {
    background-color: rgba(209, 217, 230, 0.45);
  }

  ::v-deep .el-table__cell .cell {
    padding: 0 14px;
  }

  ::v-deep .el-tag {
    color: var(--neu-muted);
    background: transparent;
    border: 0;
    border-radius: 999px;
    box-shadow: var(--neu-recessed-xs);
    font-weight: 500;
  }

  ::v-deep .el-tag--success {
    color: var(--neu-teal-text);
  }

  ::v-deep .el-tag--danger {
    color: var(--neu-danger-text);
  }

  ::v-deep .el-tag--warning {
    color: var(--neu-amber-text);
  }
}

.progress-row,
.progress-detail,
.record-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.progress-row {
  gap: 6px 12px;

  & + .progress-row {
    margin-top: 8px;
  }
}

.pt-name {
  font-weight: 500;
}

.progress-count {
  color: var(--neu-muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;

  &.success {
    color: var(--neu-teal-text);
  }

  &.fail {
    color: var(--neu-danger-text);
  }

  &.fail-clickable {
    cursor: pointer;
    text-decoration: underline dotted;
    text-underline-offset: 3px;

    &:hover {
      color: var(--neu-text);
    }
  }
}

.shot-body {
  min-height: 200px;
  max-height: 68vh;
  overflow: auto;
  text-align: center;
}

.shot-path {
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--neu-muted);
  word-break: break-all;
}

.shot-img {
  max-width: 100%;
  border: 0;
  border-radius: var(--neu-radius-control);
  box-shadow: var(--neu-recessed);
}

.shot-empty {
  padding: 40px 0;
  font-size: 13px;
  color: var(--neu-muted);
}

.shot-error {
  color: var(--neu-danger-text);
  background: transparent;
}
</style>
