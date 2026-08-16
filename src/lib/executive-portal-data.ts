export type ExecutiveRoleId = "ceo" | "cmo" | "cto";

export interface PortalLeader {
  name: string;
  role: string;
  focus: string[];
}

export interface PortalAction {
  name: string;
  eventName: string;
  type: "success" | "info" | "warning";
}

export interface PortalRoleData {
  title: string;
  badge: string;
  colorClass: "emerald" | "purple" | "sky";
  badgeColor: string;
  btnColor: string;
  email: string;
  icon: string;
  leadership?: PortalLeader[];
  actions: PortalAction[];
  initialLogs: string[];
}

export const PORTAL_ROLES: Record<ExecutiveRoleId, PortalRoleData> = {
  ceo: {
    title: "Chief Executive Officer",
    badge: "CEO",
    colorClass: "emerald",
    badgeColor: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    btnColor: "bg-emerald-600 hover:bg-emerald-500",
    email: "ceo@netzor.com",
    icon: "line-chart",
    leadership: [
      { name: "Absalom K Aliyas", role: "Founder / CEO / CCSO", focus: ["Strategy", "Security", "Growth", "Governance", "Risk"] },
      { name: "Yoojin Babu", role: "Cofounder / CTO / CDO", focus: ["Technology", "Innovation", "Delivery", "Architecture", "Transformation"] },
      { name: "Emilove K Eliyas", role: "CFO / CMO", focus: ["Finance", "Marketing", "Growth", "Analytics", "Value Creation"] },
    ],
    actions: [
      { name: "Approve Enterprise Budget", eventName: "budget_approved", type: "success" },
      { name: "Launch Global Strategy Initiative", eventName: "initiative_launched", type: "info" },
      { name: "Schedule Board Audit", eventName: "board_scheduled", type: "warning" },
    ],
    initialLogs: [
      "Secure session established with CEO secure gateway.",
      "Loading Global Strategy Roadmap for Q3/Q4...",
      "System Check: Financial APIs linked, 200 OK.",
      "Welcome back, Commander-In-Chief.",
    ],
  },
  cmo: {
    title: "Chief Marketing Officer",
    badge: "CMO",
    colorClass: "purple",
    badgeColor: "text-purple-400 bg-purple-500/10 border-purple-500/20",
    btnColor: "bg-purple-600 hover:bg-purple-500",
    email: "cmo@netzor.com",
    icon: "megaphone",
    actions: [
      { name: "Deploy New Ad Campaigns", eventName: "campaign_deployed", type: "success" },
      { name: "Optimize Marketing Spend Engine", eventName: "spend_optimized", type: "info" },
      { name: "Initiate Customer Loyalty Survey", eventName: "survey_started", type: "warning" },
    ],
    initialLogs: [
      "Session authorized for CMO core console.",
      "Initializing brand sentiment and traction monitoring metrics...",
      "Active campaign pipelines loading... OK",
      "Ad conversion optimization suite active.",
    ],
  },
  cto: {
    title: "Chief Technology Officer",
    badge: "CTO",
    colorClass: "sky",
    badgeColor: "text-sky-400 bg-sky-500/10 border-sky-500/20",
    btnColor: "bg-blue-600 hover:bg-blue-500",
    email: "cto@netzor.com",
    icon: "cpu",
    actions: [
      { name: "Run Cluster Security Patch", eventName: "patch_complete", type: "success" },
      { name: "Deploy Production Pipeline v4.9", eventName: "deploy_started", type: "info" },
      { name: "Rebalance Traffic Gateways", eventName: "gateways_rebalanced", type: "warning" },
    ],
    initialLogs: [
      "CTO Terminal established with root cluster authority.",
      "Checking system diagnostic charts... Green state across all regions.",
      "Kubernetes node pools active and autoscaling enabled.",
      "Firewalls active. IPS/IDS scanning fully Operational.",
    ],
  },
};

export const ROLE_COLOR_STYLES: Record<
  PortalRoleData["colorClass"],
  {
    spinner: string;
    icon: string;
    badge: string;
    sparkline: string;
    actionBtn: string;
    actionHover: string;
    glow: string;
    cardHover: string;
  }
> = {
  emerald: {
    spinner: "border-emerald-500",
    icon: "text-emerald-400",
    badge: "bg-emerald-500/10 border-emerald-500/20 text-emerald-400",
    sparkline: "text-emerald-500",
    actionBtn: "bg-slate-900 border-slate-800 hover:bg-slate-800",
    actionHover: "group-hover/btn:text-emerald-400",
    glow: "glow-ceo",
    cardHover: "hover:border-emerald-500/30",
  },
  purple: {
    spinner: "border-purple-500",
    icon: "text-purple-400",
    badge: "bg-purple-500/10 border-purple-500/20 text-purple-400",
    sparkline: "text-purple-500",
    actionBtn: "bg-slate-900 border-slate-800 hover:bg-slate-800",
    actionHover: "group-hover/btn:text-purple-400",
    glow: "glow-cmo",
    cardHover: "hover:border-purple-500/30",
  },
  sky: {
    spinner: "border-sky-500",
    icon: "text-sky-400",
    badge: "bg-sky-500/10 border-sky-500/20 text-sky-400",
    sparkline: "text-sky-500",
    actionBtn: "bg-slate-900 border-slate-800 hover:bg-slate-800",
    actionHover: "group-hover/btn:text-sky-400",
    glow: "glow-cto",
    cardHover: "hover:border-sky-500/30",
  },
};
