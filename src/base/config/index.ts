// 创建、读取和更新应用配置文件，发现无效配置时可备份旧文件并恢复默认值。
import { data } from "../../platform";

// 所有配置文件统一保存在应用数据目录的这个文件夹中。
export const CONFIG_DIRECTORY = "configs";

// 配置文件中一个设置项可以保存的值。
export type JsonValue = string | number | boolean | null | JsonValue[] | JsonObject;
// 一组按名称保存的设置项，也可以作为某个设置项的值。
export interface JsonObject {
    [key: string]: JsonValue;
}

// 记住每份配置的默认设置，供后续补齐缺失项和检查设置类型。
const defaultConfigs = new Map<string, JsonObject>();

// 所有配置共用一条队列，从读取旧值到写回文件都按调用顺序执行。
let writeQueue: Promise<unknown> = Promise.resolve();

// 上一笔成功或失败都继续执行下一笔，每个调用方只收到自己这笔的结果或错误。
function enqueueWrite<T>(operation: () => Promise<T>): Promise<T> {
    const result = writeQueue.then(
        operation,
        operation,
    );
    writeQueue = result;
    return result;
}

// 判断一个值能否按设置名逐项处理。对象可以逐项处理，数组和空值作为单个设置值处理。
function isObject(value: unknown): value is JsonObject {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

// 检查这份配置里是否有指定的键。
function hasOwn(values: JsonObject, key: string) {
    return Object.prototype.hasOwnProperty.call(values, key);
}

// 检查设置值是否与默认值同类。
function matchesLeafType(defaultValue: JsonValue, currentValue: JsonValue) {
    // 数组只检查类型，不逐项校验内容。
    if (Array.isArray(defaultValue)) {
        return Array.isArray(currentValue);
    }
    // 默认值为 null 时只接受 null。
    if (defaultValue === null) {
        return currentValue === null;
    }
    return typeof defaultValue === typeof currentValue;
}

// 以默认配置为准，检查并补齐当前设置。
function normalize(defaults: JsonObject, current: JsonObject): JsonObject {
    const result: JsonObject = {};
    // 按默认配置的顺序逐项整理，当前配置里多出的键会被忽略。
    for (const key of Object.keys(defaults)) {
        const defaultValue = defaults[key];
        // 缺少的设置用默认值补齐。复制一份，避免以后修改这项设置时连默认值也被改掉。
        if (!hasOwn(current, key)) {
            result[key] = structuredClone(defaultValue);
            continue;
        }

        const currentValue = current[key];
        // 如果默认配置在这里定义了一组子设置，当前值也必须是对象。
        if (isObject(defaultValue)) {
            if (!isObject(currentValue)) {
                throw new Error(`配置字段类型错误：${key}`);
            }
            // 逐项整理这组子设置，保留用户已改过的有效值，只补齐缺少的项。
            result[key] = normalize(defaultValue, currentValue);
            continue;
        }

        // 已填写的值如果类型不匹配，立即报错，由调用方决定如何处理这份配置。
        if (!matchesLeafType(defaultValue, currentValue)) {
            throw new Error(`配置字段类型错误：${key}`);
        }
        // 数值设置不能是 NaN 或正负无穷，否则保存为 JSON 时会变成 null。
        if (typeof currentValue === "number" && !Number.isFinite(currentValue)) {
            throw new Error(`配置数值无效：${key}`);
        }
        // 校验通过后沿用当前值。数组整项保留，不与默认数组逐个合并。
        result[key] = currentValue;
    }
    return result;
}

// 读取配置文件文本，确认最外层是一组有名字的设置，再按默认配置逐项检查。
function parseValues(text: string, defaults: JsonObject) {
    const parsed: unknown = JSON.parse(text);
    if (!isObject(parsed)) {
        throw new Error("配置根节点必须是对象");
    }
    return normalize(defaults, parsed);
}

// 将整份配置写回对应文件，覆盖上一次保存的内容。
function writeAll(name: string, values: JsonObject) {
    const contents = `${JSON.stringify(values, null, 2)}\n`;
    return data.write([CONFIG_DIRECTORY, `${name}.json`], contents);
}

// 取出初始化时登记的默认设置，找不到时报告这份配置尚未初始化。
function getDefaults(name: string) {
    const defaults = defaultConfigs.get(name);
    if (defaults === undefined) {
        throw new Error(`配置尚未初始化：${name}`);
    }
    return defaults;
}

// 给无效配置生成带时间戳的备份文件名，便于查找原设置。
function invalidFileName(name: string) {
    const timestamp = new Date().toISOString().replace(/[.:]/g, "-");
    return `${name}_${timestamp}_invalid.json`;
}

// 调用方根据初始化结果区分首次创建、正常加载和损坏后的恢复。
type InitializationResult =
    | { status: "created" | "loaded" }
    | {
        status: "restored";
        backupName: string;
        reason: unknown;
    };

// 初始化也会写回配置，先保留本次默认值，再与普通更新一起排队。
export async function initialize(
    name: string,
    defaults: JsonObject,
): Promise<InitializationResult> {
    const defaultSnapshot = structuredClone(defaults);
    // 轮到本次初始化时才检查和读取配置文件。
    return enqueueWrite(function prepareConfig() {
        return initializeFile(
            name,
            defaultSnapshot,
        );
    });
}

// 配置损坏时先备份再恢复，只有实际读写或备份失败才中止初始化。
async function initializeFile(
    name: string,
    defaultSnapshot: JsonObject,
): Promise<InitializationResult> {
    const fileName = `${name}.json`;

    // 首次使用时直接写入整份默认配置。
    let values = defaultSnapshot;
    const exists = await data.exists([
        CONFIG_DIRECTORY,
        fileName,
    ]);
    if (exists) {
        const text = await data.read([CONFIG_DIRECTORY, fileName]);
        try {
            // 保留有效设置，补齐缺失项，过滤未声明的设置。
            values = parseValues(text, defaultSnapshot);
        } catch (error) {
            // 先备份原文件。恢复成功后，调用方可以继续读取默认设置。
            const backupName = invalidFileName(name);
            await data.rename([CONFIG_DIRECTORY, fileName], [CONFIG_DIRECTORY, backupName]);
            await writeAll(name, defaultSnapshot);
            defaultConfigs.set(name, defaultSnapshot);
            return {
                status: "restored",
                backupName,
                reason: error,
            };
        }
    }

    // 写入成功后再登记本次读写使用的默认设置。
    await writeAll(name, values);
    defaultConfigs.set(name, defaultSnapshot);
    if (exists) {
        return { status: "loaded" };
    }
    return { status: "created" };
}

// 读取整份配置，在返回结果中补齐缺失项并忽略未声明的设置。
export async function readAll(name: string): Promise<JsonObject> {
    const defaults = getDefaults(name);
    const text = await data.read([CONFIG_DIRECTORY, `${name}.json`]);
    return parseValues(text, defaults);
}

// 读取最外层指定设置的当前值，找不到时抛错。
export async function readValue(
    name: string,
    key: string,
): Promise<JsonValue> {
    const values = await readAll(name);
    if (!hasOwn(values, key)) {
        throw new Error(`配置键不存在：${name}.${key}`);
    }
    return values[key];
}

// 更新配置时先排队，确保读取的是前一笔操作完成后的文件。
export function writeValue(
    name: string,
    key: string,
    value: JsonValue,
): Promise<void> {
    // 等待先前的初始化和更新完成，再校验设置并写回整份配置。
    return enqueueWrite(async function updateConfig() {
        const defaults = getDefaults(name);
        if (!hasOwn(defaults, key)) {
            throw new Error(`配置键未声明：${name}.${key}`);
        }

        const values = await readAll(name);
        values[key] = value;
        const normalized = normalize(
            defaults,
            values,
        );
        await writeAll(
            name,
            normalized,
        );
    });
}

// 供其他模块初始化配置、读取整份配置或读写单个设置。
export const Config = {
    initialize,
    readAll,
    readValue,
    writeValue,
};
