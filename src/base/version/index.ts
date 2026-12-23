// 应用自身的版本由基础层统一提供，供启动日志和界面读取。
import { version } from "./config.json";

// 返回不带显示前缀的版本号，调用方按使用场景排版。
export function getVersion(): string {
    return version;
}
