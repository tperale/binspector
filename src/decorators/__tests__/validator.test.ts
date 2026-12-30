import { useValidators, Enum, Match, Validate } from '../validator.ts'
import { Uint8, Count } from '../../index.ts'
import { RelationNotDefinedError, ValidationTestFailed } from '../../error.ts'
import Meta from '../../metadatas.ts'
import type { InstantiableObject } from '../../types.ts'

function testValidator (TargetClass: InstantiableObject<any>, field: string, preFunc?: (instance: any) => void): void {
  const instance = new TargetClass()

  if (preFunc !== undefined) {
    preFunc(instance)
  }

  const metadata = TargetClass[Symbol.metadata] as NonNullable<DecoratorMetadataObject>

  const validators = Meta.getValidators(metadata, field)
  useValidators(validators, instance[field], instance)
}

function testErrorValidator (TargetClass: InstantiableObject<any>, field: string, preFunc?: (instance: any) => void): void {
  expect(() => {
    testValidator(TargetClass, field, preFunc)
  }).toThrow(ValidationTestFailed)
}

describe('@Match', () => {
  describe('with single value', () => {
    class TestClass {
      @Match(2, { primitiveCheck: false })
      field: number
    }

    it('should match equal property', () => {
      testValidator(TestClass, 'field', (x) => {
        x.field = 2
      })
    })
    it('should throw an error because the property is not matching the rule', () => {
      testErrorValidator(TestClass, 'field', (x) => {
        x.field = 1
      })
    })
  })

  describe('with "each" option', () => {
    class TestClass {
      @Match(2, { each: true, primitiveCheck: false })
      field: number[]
    }

    it('should match every element', () => {
      testValidator(TestClass, 'field', (x) => {
        x.field = [2, 2, 2]
      })
    })
    it('should match with no elements', () => {
      testValidator(TestClass, 'field', (x) => {
        x.field = []
      })
    })
    it('should throw if one element doesn\'t match', () => {
      testErrorValidator(TestClass, 'field', (x) => {
        x.field = [2, 2, 1]
      })
    })
  })

  describe('with a list of accepted values', () => {
    class TestClass {
      @Match(['a', 'b', 'c'], { primitiveCheck: false })
      field: string
    }

    it('should match argument array with single value', () => {
      testValidator(TestClass, 'field', (x) => {
        x.field = 'b'
      })
    })
    it('should throw if the value is not in the list', () => {
      testErrorValidator(TestClass, 'field', (x) => {
        x.field = 'z'
      })
    })
  })

  describe('with an array to compare', () => {
    class TestClass {
      @Match([1, 2, 3], { primitiveCheck: false })
      field: number[]
    }

    it('should match two arrays', () => {
      testValidator(TestClass, 'field', (x) => {
        x.field = [1, 2, 3]
      })
    })
    it('should throw an error w/ mismatching element', () => {
      testErrorValidator(TestClass, 'field', (x) => {
        x.field = [1, 2, 4]
      })
    })
    it('should throw if an element is missing', () => {
      testErrorValidator(TestClass, 'field', (x) => {
        x.field = [1, 2]
      })
    })
    it.failing('should throw an error w/ additional element', () => {
      testErrorValidator(TestClass, 'field', (x) => {
        x.field = [1, 2, 3, 4]
      })
    })
  })
})

describe('@Validate', () => {
  it('should validate single entry', () => {
    class TestClass {
      value: number

      @Validate((x, instance) => x === instance.value, { primitiveCheck: false })
      field: number
    }

    testValidator(TestClass, 'field', (x) => {
      x.value = 2
      x.field = 2
    })
  })
  it('should validate array input', () => {
    class TestClass {
      @Validate(x => x[0] === 1, { primitiveCheck: false })
      field: number[]
    }

    testValidator(TestClass, 'field', (x) => {
      x.field = [1, 2, 3]
    })
  })
  it('should throw if the function returns false', () => {
    class TestClass {
      @Validate(x => x === 1, { primitiveCheck: false })
      field: number
    }

    testErrorValidator(TestClass, 'field', (x) => {
      x.field = 2
    })
  })
})

describe('@Enum', () => {
  enum Type {
    ReadOnly = 1,
    ReadWrite = 2,
  }

  describe('with a single value', () => {
    class TestClass {
      @Enum(Type, { primitiveCheck: false })
      field: Type
    }

    it('should pass with enum plain value', () => {
      testValidator(TestClass, 'field', (x) => {
        x.field = 1
      })
    })
    it('should pass with enum accessor', () => {
      testValidator(TestClass, 'field', (x) => {
        x.field = Type.ReadWrite
      })
    })
    it('should throw an error because the property value is not part of the "enum"', () => {
      testErrorValidator(TestClass, 'field', (x) => {
        x.field = 3
      })
    })
  })

  describe('with "each" option', () => {
    class TestClass {
      @Enum(Type, { each: true, primitiveCheck: false })
      field: Type[]
    }

    it('should work with enum decorator and each member of array', () => {
      testValidator(TestClass, 'field', (x) => {
        x.field = [1, 1, 2]
      })
    })
    it('should throw if one element is not in the enum', () => {
      testErrorValidator(TestClass, 'field', (x) => {
        x.field = [1, 3]
      })
    })
  })

  it('should not accept an array without the "each" option', () => {
    class TestClass {
      // @ts-expect-error an array property requires `each: true`
      @Enum(Type, { primitiveCheck: false })
      field: Type[]
    }

    testErrorValidator(TestClass, 'field', (x) => {
      x.field = [1, 2]
    })
  })
})

describe('@Validator: options', () => {
  it('should not throw if "optional" is set', () => {
    class TestClass {
      @Match(1, { optional: true, primitiveCheck: false })
      field: number
    }

    testValidator(TestClass, 'field', (x) => {
      x.field = 2
    })
  })
  it('should not throw if "optional" and "each" are set', () => {
    class TestClass {
      @Match(1, { optional: true, each: true, primitiveCheck: false })
      field: number[]
    }

    testValidator(TestClass, 'field', (x) => {
      x.field = [1, 2]
    })
  })
  it('should use the custom "message" in the error', () => {
    class TestClass {
      @Match(1, { message: 'wrong magic', primitiveCheck: false })
      field: number
    }

    expect(() => {
      testValidator(TestClass, 'field', (x) => {
        x.field = 2
      })
    }).toThrow('wrong magic')
  })
})

describe('@Validator: errors', () => {
  it('should throw if no relation is defined', () => {
    expect(() => {
      class TestClass {
        @Match(1)
        field: number
      }
    }).toThrow(RelationNotDefinedError)
  })
})

describe('@Validator: with "binread"', () => {
  it('should match field with number', () => {
    class Protocol {
      @Match(0x01)
      @Uint8
      field: number
    }

    expect([0x01]).toBinReadAs(Protocol, {
      field: 0x01,
    })
  })
  it('should match field with array', () => {
    class Protocol {
      @Match([0x01, 0x02])
      @Count(2)
      @Uint8
      field: number[]
    }

    expect([0x01, 0x02]).toBinReadAs(Protocol, {
      field: [0x01, 0x02],
    })
  })
})
