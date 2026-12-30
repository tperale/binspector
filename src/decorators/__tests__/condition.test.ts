import { useConditions, IfThen, Else, Choice, Select } from '../condition.ts'
import { Uint8, Relation, Count, PrimitiveSymbol } from '../../index.ts'
import { isPrimitiveSymbol } from '../../types.ts'
import Meta from '../../metadatas.ts'
import type { RelationTypeProperty, PrimitiveTypeProperty } from '../primitive.ts'
import type { InstantiableObject } from '../../types.ts'

function testCondition<This> (TargetClass: InstantiableObject<This>, relation: any, post?: (relation: PrimitiveTypeProperty<This> | RelationTypeProperty<This, any> | undefined, instance: This) => void, field: keyof This = 'field' as keyof This) {
  const instance = new TargetClass()

  const metadata = TargetClass[Symbol.metadata] as NonNullable<DecoratorMetadataObject>
  const conditions = Meta.getConditions(metadata, field)
  const result = useConditions(conditions, instance)

  expect(result).toEqual(expect.objectContaining(
    isPrimitiveSymbol(relation) ? { primitive: relation } : { relation }
  ))

  if (post !== undefined) {
    post(result, instance)
  }
}

describe('@IfThen/@Else', () => {
  describe('with single condition', () => {
    class TestClass {
      testField: number = 1

      @IfThen((obj: TestClass) => obj.testField === 1, PrimitiveSymbol.u8)
      field: number
    }

    it('return a u8 primitive', () => {
      testCondition(TestClass, PrimitiveSymbol.u8)
    })
    it('should work with binread', () => {
      expect([0x08]).toBinReadAs(TestClass, { field: 0x08 })
    })
    it('should work E2E', () => {
      expect([0x08]).toBinReadWriteAs(TestClass)
    })
  })

  describe('with ifthen else condition', () => {
    class TestClass {
      @IfThen(_ => true, PrimitiveSymbol.u8)
      @Else(PrimitiveSymbol.u16)
      field: number
    }

    it('return a "u8" primitive - ifthen branch', () => {
      testCondition(TestClass, PrimitiveSymbol.u8)
    })
    it('should work with binread', () => {
      expect([0x08]).toBinReadAs(TestClass, { field: 0x08 })
    })
    it('should work E2E', () => {
      expect([0x08]).toBinReadWriteAs(TestClass)
    })
  })

  describe('with ifthen else condtion - else branch', () => {
    class TestClass {
      @IfThen(_ => false, PrimitiveSymbol.u8)
      @Else(PrimitiveSymbol.u16)
      field: number
    }

    it('with ifthen else condtion', () => {
      testCondition (TestClass, PrimitiveSymbol.u16)
      // A bug used to be present that would mix the order of the conditions
      // everytime they were called
      testCondition (TestClass, PrimitiveSymbol.u16)
    })
    it('should work with binread', () => {
      expect([0x01, 0x02]).toBinReadAs(TestClass, { field: 0x0102 })
    })
    it('should work E2E', () => {
      expect([0x01, 0x02]).toBinReadWriteAs(TestClass)
    })
  })

  describe('multiple true condition', () => {
    class TestClass {
      @Uint8
      type = 2

      @IfThen(_ => _.type > 0, PrimitiveSymbol.u8)
      @IfThen(_ => _.type > 1, PrimitiveSymbol.u16)
      @Else(PrimitiveSymbol.u16)
      field: number
    }

    it('should pick the topmost true condition', () => {
      testCondition (TestClass, PrimitiveSymbol.u8)
    })
  })

  describe('mixing primitive and relation', () => {
    class SubClass {
      @Uint8
      a: number

      @Uint8
      b: number
    }

    class TestClass {
      @Uint8
      type = 1

      @IfThen(_ => _.type === 1, SubClass)
      @Else(PrimitiveSymbol.u16)
      field: number
    }

    it('should pick the subclass', () => {
      testCondition (TestClass, SubClass)
    })
    it('should binread the primitive', () => {
      expect([0x02, 0x02, 0x03]).toBinReadAs(TestClass, { field: 0x0203 })
    })
    it('should binread the subclass', () => {
      expect([0x01, 0x02, 0x03]).toBinReadAs(TestClass, { field: { a: 0x02, b: 0x03 } })
    })
  })

  describe('no matching condition', () => {
    class TestClass {
      @Uint8
      type: number

      @IfThen(_ => _.type === 1, PrimitiveSymbol.u8)
      field: number
    }

    it('should not set the field', () => {
      expect([0x02]).toBinReadAs(TestClass, { type: 0x02, field: undefined })
    })
  })
})

describe('@Choice', () => {
  describe('with single choice', () => {
    class TestClass {
      testField: number = 1

      @Choice('testField', {
        1: PrimitiveSymbol.u8,
      })
      field: number
    }

    it('return a u8 primitive', () => {
      testCondition(TestClass, PrimitiveSymbol.u8)
    })
    it('should work with binread', () => {
      expect([0x08]).toBinReadAs(TestClass, { field: 0x08 })
    })
    it('should work E2E', () => {
      expect([0x08]).toBinReadWriteAs(TestClass)
    })
  })

  describe('with function selector', () => {
    class TestClass {
      testField: number = 1

      @Choice(_ => _.testField, {
        1: PrimitiveSymbol.u8,
      })
      field: number
    }

    it('return a u8 primitive', () => {
      testCondition(TestClass, PrimitiveSymbol.u8)
    })
    it('should work with binread', () => {
      expect([0x08]).toBinReadAs(TestClass, { field: 0x08 })
    })
    it('should work E2E', () => {
      expect([0x08]).toBinReadWriteAs(TestClass)
    })
  })

  describe('passing down argument to relation constructor', () => {
    class TestArg {
      foo: number

      @Count('foo')
      @Uint8
      data: number[]

      constructor (foo: number) {
        this.foo = foo
      }
    }

    class TestClass {
      testField: number = 1

      @Choice('testField', {
        1: [TestArg, (instance: TestClass) => [instance.testField]],
      })
      field: TestArg
    }

    it('should pass a single parameter to the child relation', () => {
      testCondition(TestClass, TestArg, (relation, instance) => {
        // @ts-expect-error testing purpose no worry
        const newTestArg = new relation.relation(...relation.args(instance))
        expect(newTestArg).toEqual(expect.objectContaining({ foo: 1 }))
      })
    })
    it('should work with binread', () => {
      expect([0x08]).toBinReadAs(TestClass, { field: { foo: 1, data: [0x08] } })
    })
    it('should work E2E', () => {
      expect([0x08]).toBinReadWriteAs(TestClass)
    })
  })

  describe('passing down multiple parameters to relation constructor', () => {
    class TestArg {
      foo: number
      bar: number

      @Count('foo')
      @Uint8
      first: number[]

      @Count('bar')
      @Uint8
      second: number[]

      constructor (foo: number, bar: number) {
        this.foo = foo
        this.bar = bar
      }
    }

    class TestClass {
      foo: number = 1
      bar: number = 2

      @Choice('foo', {
        1: [TestArg, 'foo,bar'],
      })
      field: TestArg
    }

    it('should pass multiple parameters to the child relation', () => {
      testCondition(TestClass, TestArg, (relation, instance) => {
        // @ts-expect-error testing purpose no worry
        const newTestArg = new relation.relation(...relation.args(instance))
        expect(newTestArg).toEqual(expect.objectContaining({ foo: 1, bar: 2 }))
      })
    })
    it('should work with binread', () => {
      expect([0x01, 0x02, 0x03]).toBinReadAs(TestClass, { field: { first: [0x01], second: [0x02, 0x03] } })
    })
    it('should work E2E', () => {
      expect([0x01, 0x02, 0x03]).toBinReadWriteAs(TestClass)
    })
  })

  describe('with undefined entry', () => {
    class TestClass {
      testField: number = 1

      @Choice('testField', {
        1: undefined
      })
      field: number
    }

    it('should work with binread', () => {
      expect([]).toBinReadAs(TestClass, { field: undefined })
    })
  })
})

describe('@Select', () => {
  describe('with a primitive', () => {
    class TestClass {
      @Uint8
      type = 1

      @Select(_ => _.type === 1 ? PrimitiveSymbol.u8 : PrimitiveSymbol.u16)
      field: number
    }

    it('should return the primitive given by the getter', () => {
      testCondition(TestClass, PrimitiveSymbol.u8)
    })
    it('should select the type based on the current instance', () => {
      expect([0x01, 0x02]).toBinReadAs(TestClass, { type: 1, field: 0x02 })
      expect([0x02, 0x02, 0x03]).toBinReadAs(TestClass, { type: 2, field: 0x0203 })
    })
    it('should work E2E', () => {
      expect([0x01, 0x02]).toBinReadWriteAs(TestClass)
      expect([0x02, 0x02, 0x03]).toBinReadWriteAs(TestClass)
    })
  })

  describe('passing down arguments to relation constructor', () => {
    class TestArg {
      foo: number

      @Count('foo')
      @Uint8
      data: number[]

      constructor (foo: number) {
        this.foo = foo
      }
    }

    class TestClass {
      @Uint8
      length = 2

      @Select(_ => TestArg, 'length')
      field: TestArg
    }

    it('should pass the parameter to the child relation', () => {
      testCondition(TestClass, TestArg, (relation, instance) => {
        // @ts-expect-error testing purpose no worry
        expect(relation.args(instance)).toEqual([2])
      })
    })
    it('should work with binread', () => {
      expect([0x02, 0x03, 0x04]).toBinReadAs(TestClass, { field: { foo: 2, data: [0x03, 0x04] } })
    })
    it('should work E2E', () => {
      expect([0x02, 0x03, 0x04]).toBinReadWriteAs(TestClass)
    })
  })

  describe('with recursive type definition', () => {
    class Element {
      @Uint8
      type: number

      // `Protocol` is not defined yet: it can only be referenced lazily.
      // See 'bson' example.
      @Select(_ => _.type === 1 ? Protocol : PrimitiveSymbol.u8)
      data: any
    }

    class Protocol {
      @Uint8
      count: number

      @Count('count')
      @Relation(Element)
      elements: Element[]
    }

    const bytes = [0x02, 0x00, 0x2A, 0x01, 0x01, 0x00, 0x2B]

    it('should work with binread', () => {
      expect(bytes).toBinReadAs(Protocol, {
        count: 2,
        elements: [
          { type: 0, data: 0x2A },
          { type: 1, data: { count: 1, elements: [{ type: 0, data: 0x2B }] } },
        ],
      })
    })
    it('should work E2E', () => {
      expect(bytes).toBinReadWriteAs(Protocol)
    })
  })

  describe('when the getter returns undefined', () => {
    class TestClass {
      @Uint8
      type: number

      @Select(_ => undefined)
      field: number | undefined
    }

    it('should not read the field', () => {
      expect([0x01]).toBinReadAs(TestClass, { type: 1, field: undefined })
    })
    it('should work E2E', () => {
      expect([0x01]).toBinReadWriteAs(TestClass)
    })
  })
})
