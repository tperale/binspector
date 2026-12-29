export const EOF = Symbol('End Of File')

export enum PrimitiveSymbol {
  u8,
  u16,
  u24,
  u32,
  u64,
  i8,
  i16,
  i24,
  i32,
  i64,
  float32,
  float64,
}

/**
 * The execution scope defines in which part of the binary processing (read,
 * write or both).
 */
export enum ExecutionScope {
  OnRead = 0x01,
  OnWrite = 0x02,
  OnBoth = 0x03,
}

/**
 * isPrimitiveSymbol.
 *
 * @param {any} x
 * @returns {x is PrimitiveSymbol}
 */
export function isPrimitiveSymbol (x: any): x is PrimitiveSymbol {
  return Object.hasOwn(PrimitiveSymbol, x)
}

export type DecoratorMetadataObject = Record<PropertyKey, any>

/**
 * Context
 */
export type Context<This, Value> =
  | ClassAccessorDecoratorContext<This, Value>
  | ClassGetterDecoratorContext<This, Value>
  | ClassFieldDecoratorContext<This, Value>

/**
 * DecoratorType.
 */
export type DecoratorType<This, Value> = (target: undefined, context: Context<This, Value>) => void
export type ClassAndPropertyDecoratorContext<This> = ClassDecoratorContext<InstantiableObject<This>> | Context<This, unknown>
export type ClassAndPropertyDecoratorType<This> = (target: any, context: ClassAndPropertyDecoratorContext<This>) => void
export type ClassDecoratorType<This> = (target: any, context: ClassDecoratorContext<InstantiableObject<This>>) => void

/**
 * InstantiableObject.
 */
export type InstantiableObject<Target> = (new (...args: any[]) => Target)

export type Primitive<Target> = InstantiableObject<Target> | PrimitiveSymbol
