import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from 'antd';
import styles from './index.module.css';
import type { LoginProps } from './types';

import VisualDiagram, { VisualToolbarConfig } from '@horsecoder/visual-core';


import {
  VisualCanvasConfig,
  VisualElementConfig,
  VisualLinkConfig,
} from '@horsecoder/visual-core';
import StandardModelEntityWrapper from '@/components/StandardModelEntity/wrapper';
import StandardModelLinkWrapper from '@/components/StandardModelLink/wrapper';
import { getView, refreshCanvasLocked, refreshElementLocked, setView } from './handler/handler/diagramHandler';

import { first_test } from './test/first_test';
import { user_favorites_test } from './test/user_favorites_test';
import { flowRunFacade } from '@/src/flows/com.horsecoder.common.whuTalent.flowTesting.core/Run';
import { user_excel_test } from './test/user_excel_test';

interface BackendReceipt {
  service: string;
  flow: string;
  viewId: string;
  nodes: number;
  links: number;
  receivedAt: string;
}

/**
 * 组件布局: 登录
 */
const LoginPage: React.FC<LoginProps> = () => {



  // 内部数据: diagramRefInner(diagramRef)
  const diagramRef = useRef<any>(null);
  const [receipt, setReceipt] = useState<BackendReceipt | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  // 内部数据: 工具栏配置(toolbarConfig)
  const toolbarConfig: VisualToolbarConfig = useMemo(() => [], []);

  const runIntegration = async () => {
    const view = getView(diagramRef);
    if (!view) {
      setError('画布尚未加载，请稍后重试。');
      return;
    }
    setPending(true);
    setError('');
    setReceipt(null);
    try {
      const { result } = await flowRunFacade({ structure: JSON.stringify(view) });
      const payload: BackendReceipt = JSON.parse(result);
      if (payload.service !== 'flowTesting-core' || payload.flow !== 'FLOW_RUN'
        || typeof payload.nodes !== 'number' || typeof payload.links !== 'number') {
        throw new Error('响应缺少流程结构摘要');
      }
      setReceipt(payload);
    } catch {
      setError('联调请求未成功。请确认本地 Spring Boot 后端已启动。');
    } finally {
      setPending(false);
    }
  };

  useEffect(() => {
    if (diagramRef.current) {
      refreshCanvasLocked(diagramRef, false);
      setView(diagramRef, user_excel_test);
    };
  }, [])




  const elementConfig: VisualElementConfig = useMemo(
    () => ({
      components: {
        model: {
          component: StandardModelEntityWrapper,
          minSize: {
            width: 100,
            height: 55,
          },
        },
      },
    }),
    [],
  );

  const linkConfig: VisualLinkConfig = useMemo(
    () => ({
      components: {
        relation: {
          component: StandardModelLinkWrapper,
          hasArrow: true,
          showName: true,
        },
      },
    }),
    [],
  );

    const canvasConfig: VisualCanvasConfig = useMemo(
    () => ({
      toolbarConfig,
      elementConfig,
      linkConfig,
      globalConfig: {
        gridSize: 25,
      },
    }),
    [toolbarConfig, elementConfig, linkConfig],
  );


  return (
    <>
      <header className={styles.div}>
        <div>
          <h1>RSI-Flow 流程画布</h1>
          <p>发送当前画布到 Spring Boot，查看后端返回的结构摘要。</p>
        </div>
        <Button
          className={styles.divButton0}
          type="primary"
          loading={pending}
          onClick={runIntegration}
        >
          运行联调
        </Button>
      </header>
      {receipt && (
        <section className={styles.receipt} role="status">
          <strong>后端已返回 · {receipt.service} / {receipt.flow}</strong>
          <p>{receipt.nodes} 个节点 · {receipt.links} 条连线 · 画布 {receipt.viewId}</p>
          <small>POST /flowTesting-core/api/engine/flow · {receipt.receivedAt}</small>
        </section>
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}
      <VisualDiagram
        // className={styles.divDiv0}
        ref={diagramRef}
        // {...props.actions.eventsDiv}
        canvasConfig={canvasConfig}
      />
    </>
  );
};

export default LoginPage;
