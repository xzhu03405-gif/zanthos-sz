// Shared plain-text report: no HTML execution, external fetches or copied transcript.
import {localizedText,normalizeLanguage} from './locales/translate.js';
export function workflowReport(plan,language='zh',publication=null,production=null){
 language=normalizeLanguage(language);const L=(zh,en)=>language==='en'?en:localizedText(zh,language),lines=[
  '# '+plan.title,
  L('版本：','Version: ')+plan.version,
  L('目标：','Objective: ')+plan.objective,
  L('预计时长（秒）：','Planned duration (seconds): ')+plan.duration,
  L('材料确认：','Readiness: ')+(plan.confirmation?.planId===plan.id?L('此版本已人工确认','This version was confirmed by the user'):L('尚未确认，属于待准备方案','Not confirmed; preparation is still required')),
 ];
 if(plan.context)lines.push('## '+L('本次账号条件','Account inputs'),L('目标：','Goal: ')+(plan.context.goal||'—'),L('验证指标：','Metric to test: ')+plan.context.metric,L('拟用材料（非完成证明）：','Planned materials (not proof of readiness): ')+(plan.context.materials||'—'));
 for(const reference of plan.approaches?.references||[])lines.push('## '+L('采用的参考结构','Selected reference structure'),reference.title,...reference.parts.map(b=>b.start+'–'+b.end+' s · '+b.adaptation));
 if(plan.approaches?.method)lines.push('## '+L('采用的候选方法','Selected candidate approach'),plan.approaches.method.title,plan.approaches.method.expression,L('适用条件：','Applies when: ')+plan.approaches.method.applicability,L('限制：','Limitations: ')+plan.approaches.method.failure);
 if(plan.creative)lines.push('## '+L('已选标题与封面方向','Selected title and cover direction'),plan.creative.title,plan.creative.cover,L('钩子公式：','Hook formula: ')+plan.creative.hookFormula,L('画幅：','Aspect ratio: ')+plan.creative.aspectRatio,L('账号依据：','Account rationale: ')+plan.creative.rationale);
 for(const b of plan.beats)lines.push(
  '## '+b.start+'–'+b.end+' s',
  L('画面：','Shot: ')+b.shot,
  L('口播意图：','Speech intent: ')+b.speech,
  L('演示依据：','Demonstration evidence: ')+(b.proof||L('未提供，待补齐','Not provided; completion required')),
  L('所需材料：','Assets: ')+(b.assets||L('未提供，待补齐','Not provided; completion required')));
 lines.push('## '+L('拍摄清单','Filming checklist'),plan.checklist,'## '+L('依据','Evidence'));
 for(const e of plan.evidence||[])lines.push(e.id+' · '+(e.kind==='metric'?e.text:e.kind==='segment'?e.start+'–'+e.end+' s':e.kind==='comment'?L('评论样本','Comment sample'):e.kind==='public-signal'?L('公开信号','Public signal'):e.kind==='signal-question'?L('真实问题','Observed question'):L('参考作品','Reference video'))+' · '+(e.url||''));
 if(production)lines.push('## '+L('生产实录','Production record'),L('人工原始草稿：','Human original draft: ')+(production.originalDraft||'—'),L('AI 草稿：','AI draft: ')+(production.aiDraft||'—'),L('保留、删除和改写：','Kept, removed and rewritten: ')+(production.draftDifference||'—'),L('实际口播 / 字幕：','Actual spoken text / subtitles: ')+(production.actualTranscript||'—'),L('实际素材：','Actual assets: ')+(production.assets||'—'),L('成片：','Final video: ')+(production.finalVideo||'—'));
 if(publication)lines.push('## '+L('发布登记','Publication'),publication.url,L('对应方案版本：','Linked plan version: ')+publication.planVersion);
 return lines.join('\n\n');
}
