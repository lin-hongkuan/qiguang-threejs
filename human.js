import { personModel } from "./people-model.js";
import { createPerformance } from "./people-motion.js";

export function resident(T, distant = false, variant = "lin") {
  const root = new T.Group(), model = personModel(T, variant);
  root.name = variant === "zhou" ? "住户 · 周先生" : "住户 · 林女士";
  const motion = createPerformance(T, model, variant);
  motion.resetPose();
  const bounds = new T.Box3().setFromObject(model.group, true);
  const height = variant === "zhou" ? 1.78 : 1.7;
  const scale = height / (bounds.max.y - bounds.min.y);
  model.group.scale.setScalar(scale);
  model.group.position.y = -bounds.min.y * scale;
  root.add(model.group);
  root.updateMatrixWorld(true);
  model.setDetail(distant);
  Object.assign(root.userData, motion, { setDetail: model.setDetail, ready: model.ready, scale });
  return root;
}
