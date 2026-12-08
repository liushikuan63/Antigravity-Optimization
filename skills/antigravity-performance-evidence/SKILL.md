---
name: antigravity-performance-evidence
description: >-
  Measure and verify performance changes using representative workloads,
  comparable runtime conditions, and end-to-end evidence. Use when the user asks
  to diagnose a performance issue, compare an optimization, or substantiate a
  measured speedup, regression, or resource change. 用于性能问题排查和优化效果
  的实测核验。
---

# Performance Evidence Workflow

Use this workflow for performance investigations and requested performance comparisons. Use `antigravity-bug-fix` for incorrect functional behavior. When one change affects both performance and correctness, use the behavior-level regression checks alongside these measurements.

## Establish a useful comparison

1. State the decision or claim in terms of an observable metric, such as end-to-end latency, throughput, memory use, or cost. Identify the user-facing path and representative data or activity.
2. Record the source revision, build mode, runtime, relevant settings, workload, concurrency, and cache or warmup state. Read the measurement harness and confirm what the timed region counts and ignores.
3. For a quick estimate the user explicitly requested, a single run can be sufficient when labeled as one sample without an estimate of run-to-run variation. For a comparison or performance claim, collect paired observations to distinguish the result from noise and machine drift. When warmup or drift could bias the result, interleave or randomize A/B order and add paired observations until the difference can be distinguished from observed variation. If the task budget ends first, report the result as inconclusive.

## Locate the limiting work and preserve correctness

4. Run a baseline on the relevant runtime surface. Confirm the intended work completed inside the timed region, outputs are correct, and failures, rejections, or timeouts are counted. Check whether the load generator or measurement setup limits the result.
5. Use profiles, counters, or stage timings when they can identify the limiting resource or path. When instrumentation materially changes timing, collect those diagnostic runs separately. Ground the optimization in the observed limiter, then use source inspection to trace its cause.
6. Before reducing the cost of a hot path, check whether work can be safely removed or repeated work avoided. Confirm the result is unused or safely reusable and check relevant side effects and compatibility. Compare one meaningful change at a time when practical.

## Compare and report

7. Measure the change under matching conditions and verify the same correctness and error boundaries. When a local or microbenchmark result informs a user decision, also measure the representative end-to-end path and explain how much of the total it represents.
8. Report the metric and unit, revisions, workload and runtime conditions, sample count, central result and observed range, output correctness and errors, supported limiter, and evidence location. Classify the outcome as faster or slower when the measured difference exceeds observed variation, no measurable difference when adequate comparable measurements remain within that variation, inconclusive when work did not run or conditions or samples are insufficient, and failed when correctness checks fail.
9. Stop when the requested target is reached, when the difference is within measurement variation, or when remaining uncertainty cannot be reduced within the task's scope and budget.

## 中文

本流程用于性能问题排查和用户要求的优化对比。功能结果错误时使用 `antigravity-bug-fix`。同一改动同时影响性能与正确性时，将行为级回归检查与性能测量配合使用。

### 建立有效比较

1. 用可观察指标描述要做的决定或结论，例如端到端延迟、吞吐量、内存或成本，并指出用户实际经过的路径和代表性数据或操作。
2. 记录源码版本、构建方式、运行时、相关配置、负载、并发数及缓存/预热状态。阅读测量脚本，确认计时区间实际统计和忽略了什么。
3. 用户明确只要快速估算时，单次运行可以满足要求，但应标明这是一个样本且没有运行间波动估计。要比较方案或声称性能变化时，收集配对观测以区分噪声和机器漂移。预热或机器漂移可能造成偏差时，交错或随机化 A/B 顺序，并追加配对观测，直到差异能够与观测波动区分。任务预算先耗尽时报告不确定。

### 找到限制因素并保持正确性

4. 在相关运行环境执行基线测量。确认计时区间实际完成了目标工作，输出正确，并统计失败、拒绝和超时；检查负载生成器或测量设置是否先成为瓶颈。
5. 需要定位限制资源或路径时使用性能剖析、计数器或分阶段耗时。会明显改变计时的诊断性观测应单独运行。先依据测量确定限制因素，再用源码追踪其原因。
6. 降低热点成本前，检查能否安全移除无用工作或避免重复工作。先确认结果确实没有后续用途或可以安全复用，并检查相关副作用与兼容行为。条件允许时一次只比较一个有意义的改动。

### 对比并汇报

7. 在匹配条件下测量改动，并复核相同的正确性和错误边界。局部或微基准要影响用户决策时，还要测量代表性的端到端路径，并说明该部分占总耗时的比例。
8. 汇报指标和单位、源码版本、负载与运行条件、样本数、中心结果和观测范围、输出正确性及错误数、证据支持的限制因素和证据位置。测得差异超出观测波动时标为 faster 或 slower；可比测量充分且差异处于观测波动内时标为 no measurable difference；工作未实际运行或条件、样本不足时标为 inconclusive；正确性检查失败时标为 failed。
9. 达到目标、差异处于测量波动范围内，或无法在任务范围和预算内继续降低不确定性时结束。
